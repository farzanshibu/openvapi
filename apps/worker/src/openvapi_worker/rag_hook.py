"""Knowledge-base retrieval hook: embed the query, retrieve top chunks, format a context block."""
import logging

from .config import get_settings

logger = logging.getLogger("openvapi.worker.rag")


async def _resolve_embedding(kb_id: str | None) -> tuple[str, str]:
    """Look up a KB's (embedding_provider, embedding_model); default to openai if unknown.

    The query must be embedded with the same provider/model the collection was built
    with, or the vectors are incompatible and retrieval returns garbage.
    """
    default = ("openai", "text-embedding-3-small")
    if not kb_id:
        return default
    try:
        from uuid import UUID

        from openvapi_db.models import KnowledgeBase
        from openvapi_db.session import get_sessionmaker

        sessionmaker = get_sessionmaker()
        async with sessionmaker() as session:
            kb = await session.get(KnowledgeBase, UUID(kb_id))
            if kb is None:
                return default
            return kb.embedding_provider, kb.embedding_model
    except Exception:  # noqa: BLE001 - best-effort; fall back to the default embedder
        logger.exception("Failed to resolve embedding config for kb=%s", kb_id)
        return default


async def retrieve_context(
    kb_id: str | None,
    query: str,
    collection: str | None = None,
) -> str:
    """Embed `query`, retrieve the top chunks from the KB's Qdrant collection, format them.

    Returns an empty string when there is no knowledge base wired up (no kb_id/collection),
    when the query is blank, or when retrieval fails — the LLM simply gets no extra context.
    """
    if not query or not query.strip():
        return ""
    if not collection and not kb_id:
        return ""

    settings = get_settings()
    collection = collection or kb_id
    if not collection:
        return ""

    try:
        from openvapi_embeddings import make_embedder
        from openvapi_rag.qdrant_store import QdrantRagStore

        # Resolve the KB's provider/model so the query vector matches the collection.
        provider, model = await _resolve_embedding(kb_id)
        embeddings = make_embedder(
            provider, model, settings.embedding_api_key(provider)
        )
        vectors = await embeddings.embed([query])
        if not vectors:
            return ""
        query_vector = vectors[0]

        store = QdrantRagStore(url=settings.qdrant_url, api_key=settings.qdrant_api_key)
        chunks = await store.retrieve(
            collection=collection,
            query_text=query,
            query_vector=query_vector,
            top_k=5,
        )
    except Exception:  # noqa: BLE001 - retrieval is best-effort; never crash the turn
        logger.exception("RAG retrieval failed for collection=%s", collection)
        return ""

    texts = [c.text.strip() for c in chunks if getattr(c, "text", "").strip()]
    if not texts:
        return ""

    bullets = "\n".join(f"- {t}" for t in texts)
    return f"Relevant context:\n{bullets}"
