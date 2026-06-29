import uuid
from uuid import UUID

import boto3
from fastapi import APIRouter, HTTPException, status
from openvapi_db.enums import DocumentStatus
from openvapi_db.models import Document, KnowledgeBase
from sqlalchemy import select

from ..config import get_settings
from ..deps import CurrentUser, DbSession
from ..schemas import (
    DocumentCreate,
    DocumentRead,
    DocumentStatusRead,
    DocumentUploadUrlRequest,
    DocumentUploadUrlResponse,
    WebsiteDocumentCreate,
)
from ..tasks.embeddings import embed_document

router = APIRouter(prefix="/documents", tags=["documents"])


def _s3_client():
    s = get_settings()
    return boto3.client(
        "s3",
        endpoint_url=s.s3_endpoint,
        region_name=s.s3_region,
        aws_access_key_id=s.s3_access_key,
        aws_secret_access_key=s.s3_secret_key,
    )


async def _require_kb(db: DbSession, kb_id: UUID, org_id: UUID) -> KnowledgeBase:
    kb = await db.get(KnowledgeBase, kb_id)
    if kb is None or kb.organization_id != org_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Knowledge base not found")
    return kb


@router.post("", response_model=DocumentRead, status_code=status.HTTP_201_CREATED)
async def create_document(
    body: DocumentCreate, db: DbSession, user: CurrentUser
) -> Document:
    await _require_kb(db, body.knowledge_base_id, user.organization_id)
    doc = Document(
        organization_id=user.organization_id,
        knowledge_base_id=body.knowledge_base_id,
        filename=body.filename,
        source_uri=body.source_uri,
        status=DocumentStatus.PENDING,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    embed_document.delay(str(doc.id))
    return doc


@router.post(
    "/website", response_model=DocumentRead, status_code=status.HTTP_201_CREATED
)
async def create_website_document(
    body: WebsiteDocumentCreate, db: DbSession, user: CurrentUser
) -> Document:
    """Ingest a web page: the URL itself is the source_uri; the embed task fetches it
    over HTTP and extracts the page's readable text."""
    url = body.url.strip()
    if not url.startswith(("http://", "https://")):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "URL must start with http:// or https://",
        )
    await _require_kb(db, body.knowledge_base_id, user.organization_id)
    doc = Document(
        organization_id=user.organization_id,
        knowledge_base_id=body.knowledge_base_id,
        filename=url,
        source_uri=url,
        status=DocumentStatus.PENDING,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    embed_document.delay(str(doc.id))
    return doc


@router.post("/upload-url", response_model=DocumentUploadUrlResponse)
async def create_upload_url(
    body: DocumentUploadUrlRequest, db: DbSession, user: CurrentUser
) -> DocumentUploadUrlResponse:
    await _require_kb(db, body.knowledge_base_id, user.organization_id)
    settings = get_settings()
    key = (
        f"{user.organization_id}/{body.knowledge_base_id}/"
        f"{uuid.uuid4().hex}/{body.filename}"
    )

    doc = Document(
        organization_id=user.organization_id,
        knowledge_base_id=body.knowledge_base_id,
        filename=body.filename,
        source_uri=key,
        status=DocumentStatus.PENDING,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)

    client = _s3_client()
    upload_url = client.generate_presigned_url(
        "put_object",
        Params={
            "Bucket": settings.s3_bucket,
            "Key": key,
            "ContentType": body.content_type,
        },
        ExpiresIn=3600,
    )
    return DocumentUploadUrlResponse(
        document_id=doc.id, upload_url=upload_url, key=key
    )


@router.post("/{document_id}/ingest", response_model=DocumentStatusRead)
async def ingest_document(
    document_id: UUID, db: DbSession, user: CurrentUser
) -> Document:
    doc = await db.get(Document, document_id)
    if doc is None or doc.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    doc.status = DocumentStatus.PROCESSING
    await db.commit()
    await db.refresh(doc)
    embed_document.delay(str(doc.id))
    return doc


@router.get("", response_model=list[DocumentRead])
async def list_documents(
    db: DbSession,
    user: CurrentUser,
    knowledge_base_id: UUID | None = None,
) -> list[Document]:
    stmt = select(Document).where(
        Document.organization_id == user.organization_id
    )
    if knowledge_base_id is not None:
        stmt = stmt.where(Document.knowledge_base_id == knowledge_base_id)
    rows = await db.scalars(stmt)
    return list(rows)


@router.get("/{document_id}/status", response_model=DocumentStatusRead)
async def get_document_status(
    document_id: UUID, db: DbSession, user: CurrentUser
) -> Document:
    doc = await db.get(Document, document_id)
    if doc is None or doc.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    return doc
