import asyncio

from fastembed import TextEmbedding

# Native output dimension per known BGE model.
_DIMENSIONS = {
    "BAAI/bge-small-en-v1.5": 384,
    "BAAI/bge-base-en-v1.5": 768,
    "BAAI/bge-large-en-v1.5": 1024,
}


class BGEEmbeddings:
    """Local BGE embedding provider backed by fastembed."""

    def __init__(self, model: str = "BAAI/bge-small-en-v1.5") -> None:
        self._model_name = model
        self._dimensions = _DIMENSIONS.get(model, 384)
        self._model = TextEmbedding(model_name=model)

    @property
    def dimensions(self) -> int:
        return self._dimensions

    async def embed(self, texts: list[str]) -> list[list[float]]:
        # fastembed's embed() is synchronous and returns a generator of numpy
        # arrays; run it off the event loop and materialise plain float lists.
        def _run() -> list[list[float]]:
            return [vec.tolist() for vec in self._model.embed(texts)]

        return await asyncio.to_thread(_run)
