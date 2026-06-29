import httpx

# Deepgram batch (prerecorded) STT via the stable REST endpoint — version-proof,
# no SDK lock-in (the deepgram-sdk major API churns; the HTTP contract does not).
_DEEPGRAM_URL = "https://api.deepgram.com/v1/listen"


class DeepgramStt:
    """Batch speech-to-text via the Deepgram REST API."""

    def __init__(self, api_key: str, model: str = "nova-3") -> None:
        self._key = api_key
        self._model = model

    async def transcribe(self, audio: bytes, language: str = "en") -> str:
        params = {"model": self._model, "language": language, "smart_format": "true"}
        headers = {
            "Authorization": f"Token {self._key}",
            "Content-Type": "application/octet-stream",
        }
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                _DEEPGRAM_URL, params=params, content=audio, headers=headers
            )
            resp.raise_for_status()
            data = resp.json()
        return data["results"]["channels"][0]["alternatives"][0]["transcript"]
