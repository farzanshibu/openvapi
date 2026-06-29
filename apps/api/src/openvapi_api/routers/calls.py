import json
import uuid
from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from livekit import api
from openvapi_db.enums import CallStatus
from openvapi_db.models import Conversation
from sqlalchemy import select

from ..config import get_settings
from ..deps import CurrentUser, DbSession
from ..schemas import CallRead, CallStartRequest, CallStartResponse

router = APIRouter(prefix="/calls", tags=["calls"])

# Presigned recordings expire after an hour — long enough to play back, short enough that a
# leaked URL isn't a durable credential.
_RECORDING_URL_TTL_SECONDS = 3600


def _presign_recording(key: str | None) -> str | None:
    """Turn a stored recording S3 key into a short-lived presigned GET URL (or None)."""
    if not key:
        return None
    import boto3

    s = get_settings()
    client = boto3.client(
        "s3",
        endpoint_url=s.s3_endpoint,
        region_name=s.s3_region,
        aws_access_key_id=s.s3_access_key,
        aws_secret_access_key=s.s3_secret_key,
    )
    return client.generate_presigned_url(
        "get_object",
        Params={"Bucket": s.s3_bucket, "Key": key},
        ExpiresIn=_RECORDING_URL_TTL_SECONDS,
    )


def _to_call_read(convo: Conversation) -> CallRead:
    """Serialize a Conversation, presigning its recording into audio_url."""
    read = CallRead.model_validate(convo)
    read.audio_url = _presign_recording(convo.recording_url)
    return read


async def _create_room(room: str, metadata: dict) -> None:
    """Create the LiveKit room carrying agent/conversation metadata so the worker
    (auto-dispatched to it) can read ctx.room.metadata and load the right Agent."""
    s = get_settings()
    lkapi = api.LiveKitAPI(s.livekit_url, s.livekit_api_key, s.livekit_api_secret)
    try:
        await lkapi.room.create_room(
            api.CreateRoomRequest(name=room, metadata=json.dumps(metadata))
        )
    finally:
        await lkapi.aclose()


def _mint_token(room: str, identity: str) -> str:
    s = get_settings()
    if not s.livekit_api_key or not s.livekit_api_secret:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "LiveKit credentials not configured"
        )
    grants = api.VideoGrants(room_join=True, room=room)
    return (
        api.AccessToken(s.livekit_api_key, s.livekit_api_secret)
        .with_identity(identity)
        .with_grants(grants)
        .to_jwt()
    )


@router.post("/start", response_model=CallStartResponse)
async def start_call(
    body: CallStartRequest, db: DbSession, user: CurrentUser
) -> CallStartResponse:
    room = f"call-{uuid.uuid4().hex[:12]}"
    convo = Conversation(
        organization_id=user.organization_id,
        agent_id=body.agent_id,
        room_name=room,
        status=CallStatus.ACTIVE,
    )
    db.add(convo)
    await db.commit()
    await db.refresh(convo)

    token = _mint_token(room, identity=f"user-{convo.id}")
    metadata = {"agent_id": str(body.agent_id), "conversation_id": str(convo.id)}
    if body.background_sound:
        metadata["background_sound"] = body.background_sound
    await _create_room(room, metadata)
    return CallStartResponse(
        room=room,
        token=token,
        url=get_settings().livekit_url,
        conversation_id=convo.id,
    )


@router.get("", response_model=list[CallRead])
async def list_calls(db: DbSession, user: CurrentUser) -> list[CallRead]:
    rows = await db.execute(
        select(Conversation)
        .where(Conversation.organization_id == user.organization_id)
        .order_by(Conversation.started_at.desc())
    )
    return [_to_call_read(c) for c in rows.scalars().all()]


@router.post("/{call_id}/end", response_model=CallRead)
async def end_call(call_id: UUID, db: DbSession, user: CurrentUser) -> Conversation:
    convo = await db.get(Conversation, call_id)
    if convo is None or convo.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Call not found")
    convo.status = CallStatus.COMPLETED
    convo.ended_at = datetime.now(UTC)
    if convo.started_at is not None:
        convo.duration_seconds = int(
            (convo.ended_at - convo.started_at).total_seconds()
        )
    await db.commit()
    await db.refresh(convo)
    return convo


@router.get("/{call_id}", response_model=CallRead)
async def get_call(call_id: UUID, db: DbSession, user: CurrentUser) -> CallRead:
    convo = await db.get(Conversation, call_id)
    if convo is None or convo.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Call not found")
    return _to_call_read(convo)
