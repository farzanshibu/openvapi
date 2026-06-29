"""LiveKit Agents worker entrypoint.

Form: WorkerOptions(entrypoint_fnc=...) + cli.run_app(server) — the documented 1.6.4
quickstart pattern (see __main__.py). Imports cleanly without creds; the pipeline only
runs once cli.run_app connects with LiveKit + provider keys present.
"""
import asyncio
import json
import logging
from datetime import UTC, datetime

from livekit import rtc
from livekit.agents import (
    Agent,
    AgentSession,
    AudioConfig,
    BackgroundAudioPlayer,
    BuiltinAudioClip,
    JobContext,
    RecordingOptions,
    RunContext,
    WorkerOptions,
    function_tool,
)
from livekit.agents.beta.tools import EndCallTool
from livekit.agents.llm import ChatContext, ChatMessage, ImageContent
from livekit.agents.voice.agent_session import TurnHandlingOptions
from livekit.agents.voice.room_io import RoomInputOptions
from livekit.agents.voice.turn import EndpointingOptions, PreemptiveGenerationOptions
from livekit.plugins import silero

from .config import get_settings
from .providers import AgentConfig, build_llm, build_stt, build_tts, load_agent_config
from .rag_hook import retrieve_context
from .recording import upload_recording
from .tools import build_tools

logger = logging.getLogger("openvapi.worker.agent")

# Map LiveKit ChatRole -> our MessageRole values (StrEnum string values).
_ROLE_MAP = {
    "user": "user",
    "assistant": "assistant",
    "system": "system",
    "developer": "system",
}


class _LatestFrame:
    """Holds the most recent video frame from the caller's camera/screen-share track.

    A single mutable slot updated by the video reader task; read on each user turn so the
    agent (a multimodal LLM) can 'see' what the caller is sharing for added context.
    """

    def __init__(self) -> None:
        self.frame: rtc.VideoFrame | None = None


class OpenVapiAgent(Agent):
    def __init__(
        self, config: AgentConfig, latest_frame: _LatestFrame | None = None
    ) -> None:
        # Prebuilt EndCallTool: gracefully ends the call, deletes the room (disconnecting
        # all participants, incl. SIP callers), then shuts the session down. Replaces the
        # old hand-rolled end_call that only deleted the room. Its tools are merged with the
        # agent's configured tools.
        end_call_tool = EndCallTool(
            extra_description=(
                "End the call when the conversation is finished — the user says goodbye, "
                "asks to hang up, or their request is fully resolved."
            ),
        )
        super().__init__(
            instructions=config.instructions,
            tools=[*build_tools(config), *end_call_tool.tools],
        )
        self._config = config
        self._latest_frame = latest_frame

    async def on_user_turn_completed(
        self, turn_ctx: ChatContext, new_message: ChatMessage
    ) -> None:
        # Attach the current shared-screen / camera frame to the user's turn so the LLM
        # answers with visual context. No frame (nothing shared) -> plain audio turn.
        frame = self._latest_frame.frame if self._latest_frame else None
        if frame is not None:
            new_message.content.append(ImageContent(image=frame))

    @function_tool
    async def search_knowledge_base(self, context: RunContext, query: str) -> str:
        """Search the agent's knowledge base for information relevant to the query."""
        return await retrieve_context(
            self._config.knowledge_base_id,
            query,
            collection=self._config.kb_collection,
        )


# Room data topics the dashboard subscribes to (useDataChannel(topic)).
_TOOL_CALL_TOPIC = "tool_call"
_TRANSCRIPT_TOPIC = "transcript"


def _publish_data(room, payload: bytes, topic: str) -> None:
    """Fire-and-forget publish that no-ops once the room is tearing down.

    publish_data is awaited inside the task, so its failures are caught here rather than
    surfacing as unhandled-task exceptions. During end_call / shutdown the peer connection
    closes; skipping the publish then avoids spamming DataChannel errors on the client."""

    async def _send() -> None:
        try:
            if not room.isconnected():
                return
            await room.local_participant.publish_data(
                payload, topic=topic, reliable=True
            )
        except Exception:  # noqa: BLE001 - telemetry, never break the call
            logger.debug("publish_data on %s skipped during teardown", topic)

    asyncio.create_task(_send())


def _publish_transcript(room, role: str, text: str) -> None:
    """Publish a finalized conversation turn (role + text) so the Meet UI can render
    role-tagged bubbles in real time. Best-effort."""
    _publish_data(room, json.dumps({"role": role, "text": text}).encode(), _TRANSCRIPT_TOPIC)


async def _read_video_into(holder: "_LatestFrame", track: rtc.Track) -> None:
    """Continuously read frames from a subscribed video track into the latest-frame slot."""
    stream = rtc.VideoStream(track)
    try:
        async for event in stream:
            holder.frame = event.frame
    except Exception:  # noqa: BLE001 - a dropped video track must not crash the call
        logger.exception("Video stream reader stopped")
    finally:
        await stream.aclose()

# Background-sound presets exposed to the test console. Maps a short id -> the LiveKit
# builtin ambient clip.
_AMBIENT_CLIPS = {
    "office": BuiltinAudioClip.OFFICE_AMBIENCE,
    "cafe": BuiltinAudioClip.CROWDED_ROOM,
    "city": BuiltinAudioClip.CITY_AMBIENCE,
}


def _publish_tool_calls(room, event) -> None:
    """Publish a function_tools_executed event to the room as JSON so the dashboard can
    render live tool-call cards. Best-effort: a publish failure must not affect the call."""
    try:
        calls = [
            {"call_id": c.call_id, "name": c.name, "arguments": c.arguments}
            for c in event.function_calls
        ]
        outputs = [
            {
                "call_id": o.call_id,
                "name": o.name,
                "output": o.output,
                "is_error": o.is_error,
            }
            for o in event.function_call_outputs
        ]
        payload = json.dumps({"calls": calls, "outputs": outputs}).encode()
        _publish_data(room, payload, _TOOL_CALL_TOPIC)
    except Exception:  # noqa: BLE001 - telemetry, never break the call
        logger.exception("Failed to publish tool-call event")


def _build_background_audio(sound: str | None) -> BackgroundAudioPlayer | None:
    """Construct a BackgroundAudioPlayer for the requested ambient preset, or None if off.

    Keyboard typing plays as the 'thinking' sound (while the LLM generates) regardless of
    the ambient choice, masking generation latency with a natural operator-at-a-desk feel.
    """
    if not sound or sound == "off":
        return None
    ambient = _AMBIENT_CLIPS.get(sound)
    if ambient is None:
        return None
    return BackgroundAudioPlayer(
        ambient_sound=AudioConfig(ambient, volume=0.6),
        thinking_sound=[
            AudioConfig(BuiltinAudioClip.KEYBOARD_TYPING, volume=0.8, probability=0.7),
            AudioConfig(BuiltinAudioClip.KEYBOARD_TYPING2, volume=0.7, probability=0.3),
        ],
    )


async def _record_message(conversation_id: str, role: str, content: str) -> None:
    """Best-effort write of a single transcript turn to the messages table."""
    if not conversation_id or not content or not content.strip():
        return
    try:
        from openvapi_db.enums import MessageRole
        from openvapi_db.models import Message
        from openvapi_db.session import get_sessionmaker

        mapped = _ROLE_MAP.get(role, "assistant")
        async with get_sessionmaker()() as session:
            session.add(
                Message(
                    conversation_id=conversation_id,
                    role=MessageRole(mapped),
                    content=content.strip(),
                )
            )
            await session.commit()
    except Exception:  # noqa: BLE001 - transcript recording must never break the call
        logger.exception("Failed to record transcript message")


async def _finalize_conversation(
    conversation_id: str, started_at: datetime, session_directory: str
) -> None:
    """On shutdown: upload the recording, then mark the conversation COMPLETED with
    ended_at + duration + recording_url. Recording upload is best-effort and never blocks
    finalization."""
    if not conversation_id:
        return
    recording_key = await upload_recording(session_directory, conversation_id)
    try:
        from openvapi_db.enums import CallStatus
        from openvapi_db.models import Conversation
        from openvapi_db.session import get_sessionmaker

        now = datetime.now(UTC)
        duration = max(0, int((now - started_at).total_seconds()))
        async with get_sessionmaker()() as session:
            conv = await session.get(Conversation, conversation_id)
            if conv is not None:
                conv.status = CallStatus.COMPLETED
                conv.ended_at = now
                conv.duration_seconds = duration
                if recording_key:
                    conv.recording_url = recording_key
                await session.commit()
    except Exception:  # noqa: BLE001 - shutdown cleanup is best-effort
        logger.exception("Failed to finalize conversation %s", conversation_id)


async def entrypoint(ctx: JobContext) -> None:
    # Connect first so ctx.room.metadata (set by the API at create_room time) is populated
    # before we read it; load_agent_config also falls back to the job's room metadata.
    await ctx.connect()
    config = await load_agent_config(ctx)
    session: AgentSession = AgentSession(
        vad=silero.VAD.load(),
        stt=build_stt(config),
        llm=build_llm(config),
        tts=build_tts(config),
        # Latency tuning (turn_handling — the v2 API; the flat min/max_endpointing_delay
        # + preemptive_generation kwargs are deprecated). Default max_delay (~6s) lets a
        # low-confidence end-of-turn stall the reply 2.5s+ — the main "stuck after I stop
        # talking" feel. Cap it tighter; keep a small floor so we don't cut mid-sentence.
        # Preemptive generation starts the LLM as soon as a turn looks done, hiding
        # generation latency under the endpointing wait.
        turn_handling=TurnHandlingOptions(
            endpointing=EndpointingOptions(min_delay=0.4, max_delay=2.0),
            preemptive_generation=PreemptiveGenerationOptions(enabled=True),
        ),
    )

    conversation_id = config.conversation_id
    started_at = datetime.now(UTC)

    # Latest shared-screen / camera frame, fed to the agent on each user turn for vision.
    latest_frame = _LatestFrame()

    @ctx.room.on("track_subscribed")
    def _on_track_subscribed(track, publication, participant) -> None:  # noqa: ARG001
        if track.kind == rtc.TrackKind.KIND_VIDEO:
            asyncio.create_task(_read_video_into(latest_frame, track))

    # Live tool-call feed for the Meet console: every tool execution is published to the
    # room so the dashboard can show name/args/result cards in real time.
    session.on(
        "function_tools_executed", lambda ev: _publish_tool_calls(ctx.room, ev)
    )

    # Every finalized turn (user + assistant) is published to the room for the Meet UI's
    # live transcript, and persisted to the messages table when this call has a DB row.
    def _on_item_added(event) -> None:
        item = getattr(event, "item", None)
        if not isinstance(item, ChatMessage):
            return
        text = item.text_content
        if not text:
            return
        _publish_transcript(ctx.room, item.role, text)
        if conversation_id:
            # Event handler is sync; persist off the event loop without blocking it.
            asyncio.create_task(_record_message(conversation_id, item.role, text))

    session.on("conversation_item_added", _on_item_added)

    if conversation_id:

        async def _on_shutdown() -> None:
            await _finalize_conversation(
                conversation_id, started_at, str(ctx.session_directory)
            )

        ctx.add_shutdown_callback(_on_shutdown)

    # record=RecordingOptions(audio=True, transcript=True) makes the framework write the
    # mixed call audio to ctx.session_directory/audio.ogg, independent of any LiveKit Cloud
    # project recording toggle. _finalize_conversation uploads that file to MinIO on shutdown.
    # video_enabled=True subscribes the agent to the caller's camera/screen-share track so
    # _LatestFrame stays current for the vision attach in on_user_turn_completed.
    await session.start(
        room=ctx.room,
        agent=OpenVapiAgent(config, latest_frame=latest_frame),
        record=RecordingOptions(audio=True, transcript=True),
        room_input_options=RoomInputOptions(video_enabled=True),
    )

    # Background audio (ambient + keyboard thinking sounds), if requested for this call.
    # Started after the session so it publishes onto the live room; closed on shutdown.
    background_audio = _build_background_audio(config.background_sound)
    if background_audio is not None:
        await background_audio.start(room=ctx.room, agent_session=session)
        ctx.add_shutdown_callback(background_audio.aclose)

    # Greeting: speak the configured first message as soon as the call connects, before
    # the caller says anything. session.say sends it straight to TTS (no LLM round-trip),
    # so the line is deterministic. add_to_chat_ctx (default True) appends it as an
    # assistant turn AND fires conversation_item_added, so the recorder above persists it.
    if config.greeting and config.greeting.strip():
        await session.say(config.greeting, allow_interruptions=True)


# Passed to cli.run_app in __main__. cli.run_app accepts WorkerOptions directly.
# The verified 1.6.4 API uses WorkerOptions(entrypoint_fnc=...). Same outcome through
# cli.run_app(server).
#
# LiveKit creds come from pydantic Settings (loaded from .env), NOT os.environ — the
# livekit CLI only reads LIVEKIT_* env vars, which pydantic never exports. Passing them
# explicitly here is what lets `python -m openvapi_worker dev` find LiveKit Cloud.
_settings = get_settings()
server = WorkerOptions(
    entrypoint_fnc=entrypoint,
    ws_url=_settings.livekit_url or "",
    api_key=_settings.livekit_api_key or "",
    api_secret=_settings.livekit_api_secret or "",
)
