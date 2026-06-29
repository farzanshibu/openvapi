import uuid

from fastembed import SparseTextEmbedding
from qdrant_client import AsyncQdrantClient
from qdrant_client.models import (
    Distance,
    FieldCondition,
    Filter,
    FilterSelector,
    Fusion,
    FusionQuery,
    MatchValue,
    Modifier,
    PointStruct,
    Prefetch,
    SparseVector,
    SparseVectorParams,
    VectorParams,
)

from .interface import Chunk, RetrievedChunk

_BM25_MODEL = "Qdrant/bm25"


class QdrantRagStore:
    """Hybrid (dense + sparse BM25) Qdrant store via AsyncQdrantClient."""

    def __init__(self, url: str | None = None, api_key: str | None = None) -> None:
        self._client = AsyncQdrantClient(url=url, api_key=api_key)
        # fastembed BM25 model is sync; instances are cheap to keep around.
        self._bm25 = SparseTextEmbedding(model_name=_BM25_MODEL)

    def _sparse(self, text: str) -> SparseVector:
        emb = next(iter(self._bm25.embed([text])))
        return SparseVector(
            indices=emb.indices.tolist(),
            values=emb.values.tolist(),
        )

    async def ensure_collection(self, collection: str, dim: int) -> None:
        if await self._client.collection_exists(collection):
            return
        await self._client.create_collection(
            collection_name=collection,
            vectors_config={
                "dense": VectorParams(size=dim, distance=Distance.COSINE),
            },
            sparse_vectors_config={
                "bm25": SparseVectorParams(modifier=Modifier.IDF),
            },
        )

    async def delete_collection(self, collection: str) -> None:
        """Drop a collection if it exists. Idempotent — no error when already gone."""
        if await self._client.collection_exists(collection):
            await self._client.delete_collection(collection_name=collection)

    async def ingest(self, collection: str, chunks: list[Chunk]) -> None:
        if not chunks:
            return
        points: list[PointStruct] = []
        for chunk in chunks:
            metadata = dict(chunk.metadata)
            point_id = str(metadata.get("id") or uuid.uuid4())
            payload = {"text": chunk.text, **metadata}
            points.append(
                PointStruct(
                    id=point_id,
                    vector={
                        "dense": chunk.vector,
                        "bm25": self._sparse(chunk.text),
                    },
                    payload=payload,
                )
            )
        await self._client.upsert(collection_name=collection, points=points)

    async def retrieve(
        self,
        collection: str,
        query_text: str,
        query_vector: list[float],
        top_k: int = 5,
    ) -> list[RetrievedChunk]:
        sparse = self._sparse(query_text)
        response = await self._client.query_points(
            collection_name=collection,
            prefetch=[
                Prefetch(query=query_vector, using="dense", limit=top_k * 4),
                Prefetch(query=sparse, using="bm25", limit=top_k * 4),
            ],
            query=FusionQuery(fusion=Fusion.RRF),
            limit=top_k,
            with_payload=True,
        )
        results: list[RetrievedChunk] = []
        for hit in response.points:
            payload = hit.payload or {}
            results.append(
                RetrievedChunk(
                    text=payload.get("text", ""),
                    score=hit.score,
                    metadata=payload,
                )
            )
        return results

    async def delete_by_document(self, collection: str, document_id: str) -> None:
        await self._client.delete(
            collection_name=collection,
            points_selector=FilterSelector(
                filter=Filter(
                    must=[
                        FieldCondition(
                            key="document_id",
                            match=MatchValue(value=document_id),
                        )
                    ]
                )
            ),
        )
