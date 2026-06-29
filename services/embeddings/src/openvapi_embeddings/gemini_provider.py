import asyncio

from google import genai

# Cap concurrent embed calls so a large document doesn't hammer the API / hit rate limits.
_MAX_CONCURRENCY = 8

# Native output dimension per known Gemini embedding model.
_DIMENSIONS = {
    "text-embedding-004": 768,
    "gemini-embedding-001": 3072,
    "gemini-embedding-2": 3072,
    "gemini-embedding-2-preview": 3072,
}


class GeminiEmbeddings:
    """Thin real wrapper over the Google Gemini embeddings API."""

    def __init__(
        self,
        model: str = "text-embedding-004",
        api_key: str | None = None,
    ) -> None:
        self._model = model
        self._client = genai.Client(api_key=api_key)

    @property
    def dimensions(self) -> int:
        return _DIMENSIONS.get(self._model, 768)

    async def embed(self, texts: list[str]) -> list[list[float]]:
        # gemini-embedding-* returns a SINGLE embedding when given a list of contents
        # (it treats the list as one input), so we must embed each text in its own call
        # to get one vector per chunk. Run them concurrently under a small semaphore.
        sem = asyncio.Semaphore(_MAX_CONCURRENCY)

        async def _one(text: str) -> list[float]:
            async with sem:
                resp = await self._client.aio.models.embed_content(
                    model=self._model, contents=text
                )
                embeddings = resp.embeddings or []
                return list(embeddings[0].values or []) if embeddings else []

        return await asyncio.gather(*(_one(t) for t in texts))
