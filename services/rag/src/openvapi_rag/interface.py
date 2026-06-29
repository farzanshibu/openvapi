from dataclasses import dataclass, field
from typing import Protocol, runtime_checkable


@dataclass(slots=True)
class Chunk:
    text: str
    vector: list[float]
    metadata: dict = field(default_factory=dict)


@dataclass(slots=True)
class RetrievedChunk:
    text: str
    score: float
    metadata: dict = field(default_factory=dict)


@runtime_checkable
class RagStore(Protocol):
    async def ensure_collection(self, collection: str, dim: int) -> None: ...

    async def ingest(self, collection: str, chunks: list[Chunk]) -> None: ...

    async def retrieve(
        self,
        collection: str,
        query_text: str,
        query_vector: list[float],
        top_k: int = 5,
    ) -> list[RetrievedChunk]: ...

    async def delete_by_document(self, collection: str, document_id: str) -> None: ...
