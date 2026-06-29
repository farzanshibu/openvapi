from fastapi import APIRouter, HTTPException, status
from openvapi_db.models import KnowledgeBase

from ..config import get_settings
from ..deps import CurrentUser, DbSession
from ..schemas import SearchRequest, SearchResult

router = APIRouter(prefix="/search", tags=["search"])


@router.post("", response_model=list[SearchResult])
async def search(
    body: SearchRequest, db: DbSession, user: CurrentUser
) -> list[SearchResult]:
    kb = await db.get(KnowledgeBase, body.knowledge_base_id)
    if kb is None or kb.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Knowledge base not found")

    settings = get_settings()
    from openvapi_embeddings import make_embedder
    from openvapi_rag.qdrant_store import QdrantRagStore

    embedder = make_embedder(
        kb.embedding_provider,
        kb.embedding_model,
        settings.embedding_api_key(kb.embedding_provider),
    )
    vectors = await embedder.embed([body.query])
    query_vector = vectors[0]

    store = QdrantRagStore()
    results = await store.retrieve(
        kb.qdrant_collection, body.query, query_vector, body.top_k
    )

    return [
        SearchResult(text=r.text, score=r.score, metadata=r.metadata)
        for r in results
    ]
