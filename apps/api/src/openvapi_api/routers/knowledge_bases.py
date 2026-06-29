import uuid
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from openvapi_db.models import Document, KnowledgeBase
from sqlalchemy import func, select

from ..config import get_settings
from ..deps import CurrentUser, DbSession
from ..schemas import KnowledgeBaseCreate, KnowledgeBaseRead, KnowledgeBaseUpdate

router = APIRouter(prefix="/knowledge-bases", tags=["knowledge-bases"])


def _s3_client():
    import boto3

    s = get_settings()
    return boto3.client(
        "s3",
        endpoint_url=s.s3_endpoint,
        region_name=s.s3_region,
        aws_access_key_id=s.s3_access_key,
        aws_secret_access_key=s.s3_secret_key,
    )


async def _to_read(db: DbSession, kb: KnowledgeBase) -> KnowledgeBaseRead:
    count = await db.scalar(
        select(func.count())
        .select_from(Document)
        .where(Document.knowledge_base_id == kb.id)
    )
    read = KnowledgeBaseRead.model_validate(kb)
    read.document_count = int(count or 0)
    return read


@router.post(
    "", response_model=KnowledgeBaseRead, status_code=status.HTTP_201_CREATED
)
async def create_knowledge_base(
    body: KnowledgeBaseCreate, db: DbSession, user: CurrentUser
) -> KnowledgeBaseRead:
    collection = f"kb_{uuid.uuid4().hex}"
    kb = KnowledgeBase(
        organization_id=user.organization_id,
        name=body.name,
        embedding_provider=body.embedding_provider,
        embedding_model=body.embedding_model,
        chunk_strategy=body.chunk_strategy,
        chunk_size=body.chunk_size,
        qdrant_collection=collection,
    )
    db.add(kb)
    await db.commit()
    await db.refresh(kb)

    # Provision the Qdrant collection sized for this KB's embedding model.
    settings = get_settings()
    from openvapi_embeddings import make_embedder
    from openvapi_rag.qdrant_store import QdrantRagStore

    embedder = make_embedder(
        body.embedding_provider,
        body.embedding_model,
        settings.embedding_api_key(body.embedding_provider),
    )
    store = QdrantRagStore(
        url=settings.qdrant_url, api_key=settings.qdrant_api_key or None
    )
    await store.ensure_collection(collection, embedder.dimensions)

    return await _to_read(db, kb)


@router.get("", response_model=list[KnowledgeBaseRead])
async def list_knowledge_bases(
    db: DbSession, user: CurrentUser
) -> list[KnowledgeBaseRead]:
    rows = await db.scalars(
        select(KnowledgeBase).where(
            KnowledgeBase.organization_id == user.organization_id
        )
    )
    return [await _to_read(db, kb) for kb in rows]


@router.get("/{kb_id}", response_model=KnowledgeBaseRead)
async def get_knowledge_base(
    kb_id: UUID, db: DbSession, user: CurrentUser
) -> KnowledgeBaseRead:
    kb = await db.get(KnowledgeBase, kb_id)
    if kb is None or kb.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Knowledge base not found")
    return await _to_read(db, kb)


@router.put("/{kb_id}", response_model=KnowledgeBaseRead)
async def update_knowledge_base(
    kb_id: UUID, body: KnowledgeBaseUpdate, db: DbSession, user: CurrentUser
) -> KnowledgeBaseRead:
    kb = await db.get(KnowledgeBase, kb_id)
    if kb is None or kb.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Knowledge base not found")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(kb, field, value)
    await db.commit()
    await db.refresh(kb)
    return await _to_read(db, kb)


@router.delete("/{kb_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_knowledge_base(
    kb_id: UUID, db: DbSession, user: CurrentUser
) -> None:
    kb = await db.get(KnowledgeBase, kb_id)
    if kb is None or kb.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Knowledge base not found")

    settings = get_settings()
    collection = kb.qdrant_collection

    # Collect the documents' S3 keys before the DB cascade removes the rows.
    doc_keys = list(
        await db.scalars(
            select(Document.source_uri).where(Document.knowledge_base_id == kb.id)
        )
    )

    # Drop the DB row first (Document rows cascade via FK ondelete=CASCADE).
    await db.delete(kb)
    await db.commit()

    # Then clean up external stores. Best-effort: a storage hiccup must not leave the
    # API reporting failure after the KB is already gone from the database.
    try:
        from openvapi_rag.qdrant_store import QdrantRagStore

        store = QdrantRagStore(
            url=settings.qdrant_url, api_key=settings.qdrant_api_key or None
        )
        await store.delete_collection(collection)
    except Exception:  # noqa: BLE001 - orphaned collection is recoverable, 500 is not
        pass

    if doc_keys:
        try:
            client = _s3_client()
            client.delete_objects(
                Bucket=settings.s3_bucket,
                Delete={"Objects": [{"Key": k} for k in doc_keys if k]},
            )
        except Exception:  # noqa: BLE001 - orphaned blobs are recoverable
            pass
