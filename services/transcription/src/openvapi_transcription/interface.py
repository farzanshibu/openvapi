from typing import Protocol, runtime_checkable


@runtime_checkable
class SttProvider(Protocol):
    """Batch (offline) speech-to-text. Real-time STT lives in worker plugins."""

    async def transcribe(self, audio: bytes, language: str = "en") -> str: ...
