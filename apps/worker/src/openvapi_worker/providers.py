"""Provider registry: maps an Agent row's *_provider/*_model/voice_id to plugin objects.

Classic plugin-object pattern (not LiveKit hosted-inference) so swapping a provider is a
config change on the Agent row, never a code change.
"""
import json
import logging

from livekit.plugins import cartesia, deepgram, elevenlabs, google, openai
from pydantic import BaseModel

logger = logging.getLogger("openvapi.worker.providers")


class AgentConfig(BaseModel):
    name: str = "assistant"
    instructions: str = "You are a helpful voice assistant."
    # Spoken first when the call connects; None = wait for the caller to speak first.
    greeting: str | None = None
    llm_provider: str = "openai"
    llm_model: str = "gpt-4.1-mini"
    stt_provider: str = "deepgram"
    tts_provider: str = "elevenlabs"
    voice_id: str | None = None
    knowledge_base_id: str | None = None
    # Qdrant collection name for the agent's knowledge base (resolved in load_agent_config).
    kb_collection: str | None = None
    # Tool definitions from agent.config["tools"]; each is {name,type,description,config}.
    tools: list[dict] = []
    # Conversation row to record the transcript against.
    conversation_id: str | None = None
    # Ambient background sound for this call ("office"|"cafe"|"city"|"off"|None), chosen
    # per-call in the test console and carried on the room metadata.
    background_sound: str | None = None


def build_stt(cfg: AgentConfig):
    builders = {
        "deepgram": lambda: deepgram.STT(),
        # openai whisper STT path; swap in others as plugins are added.
        "openai": lambda: openai.STT(),
    }
    return builders.get(cfg.stt_provider, builders["deepgram"])()


def build_llm(cfg: AgentConfig):
    # "gemini" and "google" both map to the livekit google plugin — "gemini" keeps the
    # provider name consistent with the embeddings registry (make_embedder("gemini", ...)).
    # thinking_budget=0 disables Gemini 2.5 "thinking": reasoning adds seconds of
    # first-token latency, which starves the TTS stream and makes the voice choppy.
    def _google():
        from google.genai import types

        return google.LLM(
            model=cfg.llm_model,
            thinking_config=types.ThinkingConfig(thinking_budget=0),
        )

    builders = {
        "openai": lambda: openai.LLM(model=cfg.llm_model),
        "google": _google,
        "gemini": _google,
    }
    return builders.get(cfg.llm_provider, builders["openai"])()


def build_tts(cfg: AgentConfig):
    def _eleven():
        return elevenlabs.TTS(voice_id=cfg.voice_id) if cfg.voice_id else elevenlabs.TTS()

    def _cartesia():
        return cartesia.TTS(voice=cfg.voice_id) if cfg.voice_id else cartesia.TTS()

    def _deepgram():
        # Deepgram Aura. voice_id carries the Aura model (e.g. "aura-2-thalia-en").
        return deepgram.TTS(model=cfg.voice_id) if cfg.voice_id else deepgram.TTS()

    builders = {"elevenlabs": _eleven, "cartesia": _cartesia, "deepgram": _deepgram}
    return builders.get(cfg.tts_provider, _eleven)()


def _read_room_identifiers(ctx) -> dict:
    """Pull {"agent_id","conversation_id"} from the live room metadata, then job metadata.

    Both are JSON strings on the LiveKit side. Either may be absent; we degrade gracefully.
    """
    candidates = []
    room = getattr(ctx, "room", None)
    if room is not None:
        candidates.append(getattr(room, "metadata", None))
    job = getattr(ctx, "job", None)
    if job is not None:
        # job.room is the proto Room from the dispatch assignment; its metadata is what
        # the API set at create_room time, and it is available even before ctx.connect().
        job_room = getattr(job, "room", None)
        if job_room is not None:
            candidates.append(getattr(job_room, "metadata", None))
        candidates.append(getattr(job, "metadata", None))

    for raw in candidates:
        if not raw:
            continue
        try:
            data = json.loads(raw)
        except (json.JSONDecodeError, TypeError):
            continue
        if isinstance(data, dict) and (data.get("agent_id") or data.get("conversation_id")):
            return data
    return {}


async def load_agent_config(ctx) -> AgentConfig:
    """Hydrate an AgentConfig from the Agent row referenced by the live room.

    Real path: read the agent_id/conversation_id off room (or job) metadata, open an async
    DB session, load the Agent row, and copy every field across. Falls back to a default
    AgentConfig if there is no DB, no agent_id, or the row is missing.
    """
    ids = _read_room_identifiers(ctx)
    agent_id = ids.get("agent_id")
    conversation_id = ids.get("conversation_id")
    background_sound = ids.get("background_sound")

    if not agent_id:
        return AgentConfig(
            conversation_id=conversation_id, background_sound=background_sound
        )

    try:
        from openvapi_db.models import Agent, KnowledgeBase
        from openvapi_db.session import get_sessionmaker

        sessionmaker = get_sessionmaker()
        async with sessionmaker() as session:
            agent = await session.get(Agent, agent_id)
            if agent is None:
                logger.warning("Agent %s not found; using default config", agent_id)
                return AgentConfig(conversation_id=conversation_id)

            kb_id = str(agent.knowledge_base_id) if agent.knowledge_base_id else None
            kb_collection = None
            if agent.knowledge_base_id is not None:
                kb = await session.get(KnowledgeBase, agent.knowledge_base_id)
                if kb is not None:
                    kb_collection = kb.qdrant_collection

            agent_cfg = agent.config or {}
            tools = agent_cfg.get("tools", []) if isinstance(agent_cfg, dict) else []

            return AgentConfig(
                name=agent.name,
                instructions=agent.instructions or AgentConfig().instructions,
                greeting=agent.greeting,
                llm_provider=agent.llm_provider,
                llm_model=agent.llm_model,
                stt_provider=agent.stt_provider,
                tts_provider=agent.tts_provider,
                voice_id=agent.voice_id,
                knowledge_base_id=kb_id,
                kb_collection=kb_collection,
                tools=tools,
                conversation_id=conversation_id,
                background_sound=background_sound,
            )
    except Exception:  # noqa: BLE001 - resilient: never block the call on config load
        logger.exception("Failed to load agent config for %s; using default", agent_id)
        return AgentConfig(
            conversation_id=conversation_id, background_sound=background_sound
        )
