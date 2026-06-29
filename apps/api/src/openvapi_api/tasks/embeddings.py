"""Document embedding pipeline (Celery task → async service code)."""

import asyncio
from uuid import UUID

import boto3
from openvapi_db.enums import DocumentStatus
from openvapi_db.models import Document
from openvapi_db.session import get_engine, get_sessionmaker

from ..config import get_settings
from .celery_app import celery_app
from .ocr import extract_text


def _s3_client():
    s = get_settings()
    return boto3.client(
        "s3",
        endpoint_url=s.s3_endpoint,
        region_name=s.s3_region,
        aws_access_key_id=s.s3_access_key,
        aws_secret_access_key=s.s3_secret_key,
    )


def _fetch_bytes(source_uri: str) -> bytes:
    # Website documents store an http(s) URL as their source_uri; fetch them directly.
    # Everything else is an S3/MinIO object key.
    if source_uri.startswith(("http://", "https://")):
        import httpx

        resp = httpx.get(source_uri, follow_redirects=True, timeout=30.0)
        resp.raise_for_status()
        return resp.content

    s = get_settings()
    client = _s3_client()
    obj = client.get_object(Bucket=s.s3_bucket, Key=source_uri)
    return obj["Body"].read()


async def _embed_document(document_id: str) -> dict:
    from openvapi_embeddings import make_embedder
    from openvapi_rag.chunking import chunk_text
    from openvapi_rag.interface import Chunk
    from openvapi_rag.qdrant_store import QdrantRagStore

    settings = get_settings()
    sessionmaker = get_sessionmaker()

    async with sessionmaker() as session:
        doc = await session.get(Document, UUID(document_id))
        if doc is None:
            return {"document_id": document_id, "status": "missing"}

        kb = doc.knowledge_base
        try:
            doc.status = DocumentStatus.PROCESSING
            await session.commit()

            data = await asyncio.to_thread(_fetch_bytes, doc.source_uri)
            text = extract_text(data, doc.filename)

            raw_chunks = chunk_text(
                text, kb.chunk_strategy, kb.chunk_size, kb.chunk_size // 10
            )

            embedder = make_embedder(
                kb.embedding_provider,
                kb.embedding_model,
                settings.embedding_api_key(kb.embedding_provider),
            )
            vectors = await embedder.embed([c["text"] for c in raw_chunks])
            if len(vectors) != len(raw_chunks):
                # An embedder must return exactly one vector per chunk; a mismatch would
                # otherwise silently drop chunks (the cause of "only one chunk embedded").
                raise ValueError(
                    f"embedder returned {len(vectors)} vectors for "
                    f"{len(raw_chunks)} chunks"
                )

            chunks = [
                Chunk(
                    text=rc["text"],
                    vector=vec,
                    metadata={
                        **rc.get("metadata", {}),
                        "document_id": str(doc.id),
                        "knowledge_base_id": str(kb.id),
                    },
                )
                for rc, vec in zip(raw_chunks, vectors, strict=True)
            ]

            store = QdrantRagStore(
                url=settings.qdrant_url, api_key=settings.qdrant_api_key or None
            )
            # Create the collection on first ingest, sized to the embedder's native
            # dimension; delete_by_document/upsert below 404 on a missing collection.
            await store.ensure_collection(kb.qdrant_collection, embedder.dimensions)
            await store.delete_by_document(kb.qdrant_collection, str(doc.id))
            await store.ingest(kb.qdrant_collection, chunks)

            doc.chunk_count = len(chunks)
            doc.status = DocumentStatus.READY
            doc.error = None
            await session.commit()
            return {
                "document_id": document_id,
                "status": "ready",
                "chunk_count": len(chunks),
            }
        except Exception as exc:  # noqa: BLE001 - record failure on the row
            await session.rollback()
            doc = await session.get(Document, UUID(document_id))
            if doc is not None:
                doc.status = DocumentStatus.FAILED
                doc.error = str(exc)[:2000]
                await session.commit()
            return {"document_id": document_id, "status": "failed", "error": str(exc)}


@celery_app.task(name="openvapi.embed_document")
def embed_document(document_id: str) -> dict:
    try:
        return asyncio.run(_embed_document(document_id))
    finally:
        # Dispose the engine so the lru_cache'd engine doesn't leak across the
        # one-shot event loop created by asyncio.run.
        asyncio.run(get_engine().dispose())
        get_engine.cache_clear()
        get_sessionmaker.cache_clear()
