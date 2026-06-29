"""Call-recording upload: take the mixed audio the framework wrote locally, transcode it
to MP3, and push it to MinIO/S3.

LiveKit Agents records both legs of the call (caller + agent, mixed) to
``ctx.session_directory / "audio.ogg"`` when recording is enabled. That file is otherwise
orphaned — nothing uploads it or records where it lives. ``upload_recording`` closes that
gap: it runs from the worker (which can reach localhost MinIO, unlike LiveKit Cloud egress),
transcodes OGG/Opus -> MP3 (smaller, universally browser-playable), uploads under
``recordings/<conversation_id>.mp3``, and returns the S3 key for the API to presign on read.

Everything here is best-effort: a failure logs and returns None so call shutdown never breaks.
"""
import asyncio
import logging
from pathlib import Path

from .config import get_settings

logger = logging.getLogger("openvapi.worker.recording")


def _transcode_to_mp3(src: Path, dst: Path) -> None:
    """Decode src (any container PyAV reads) and re-encode as MP3 at dst. Blocking/CPU-bound."""
    import av

    with av.open(str(src)) as inp, av.open(str(dst), mode="w") as out:
        in_stream = inp.streams.audio[0]
        out_stream = out.add_stream("mp3")
        for frame in inp.decode(in_stream):
            # Let the encoder restamp; source PTS from the mixed stream can be non-monotonic.
            frame.pts = None
            for packet in out_stream.encode(frame):
                out.mux(packet)
        for packet in out_stream.encode():  # flush
            out.mux(packet)


def _upload(local: Path, key: str) -> None:
    """Sync boto3 upload. Blocking; call via asyncio.to_thread."""
    import boto3

    s = get_settings()
    client = boto3.client(
        "s3",
        endpoint_url=s.s3_endpoint,
        region_name=s.s3_region,
        aws_access_key_id=s.s3_access_key,
        aws_secret_access_key=s.s3_secret_key,
    )
    content_type = "audio/mpeg" if key.endswith(".mp3") else "audio/ogg"
    with local.open("rb") as fh:
        client.put_object(
            Bucket=s.s3_bucket, Key=key, Body=fh, ContentType=content_type
        )


async def upload_recording(session_directory: str | Path, conversation_id: str) -> str | None:
    """Transcode + upload the call's audio.ogg to MinIO. Returns the S3 key, or None.

    On transcode failure, falls back to uploading the raw OGG so the recording is never lost.
    """
    src = Path(session_directory) / "audio.ogg"
    if not src.exists() or src.stat().st_size == 0:
        logger.warning("No recording found at %s; skipping upload", src)
        return None

    mp3 = src.with_suffix(".mp3")
    try:
        await asyncio.to_thread(_transcode_to_mp3, src, mp3)
        local, key = mp3, f"recordings/{conversation_id}.mp3"
    except Exception:  # noqa: BLE001 - transcode is optional; raw OGG is an acceptable fallback
        logger.exception("Transcode to MP3 failed; uploading raw OGG instead")
        local, key = src, f"recordings/{conversation_id}.ogg"

    try:
        await asyncio.to_thread(_upload, local, key)
    except Exception:  # noqa: BLE001 - upload must never break call shutdown
        logger.exception("Failed to upload recording for %s", conversation_id)
        return None

    logger.info("Uploaded call recording: %s", key)
    return key
