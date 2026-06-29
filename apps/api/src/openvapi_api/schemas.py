from datetime import datetime
from typing import Literal
from uuid import UUID

from openvapi_db.enums import CallStatus, ChunkStrategy, DocumentStatus, MessageRole, UserRole
from pydantic import BaseModel, ConfigDict, EmailStr

# ---------- Auth ----------


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    organization_name: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str | None = None
    token_type: str = "bearer"


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    organization_id: UUID
    role: UserRole


# ---------- Agents ----------


class AgentCreate(BaseModel):
    name: str
    instructions: str = ""
    greeting: str | None = None
    llm_provider: str = "openai"
    llm_model: str = "gpt-4.1-mini"
    stt_provider: str = "deepgram"
    tts_provider: str = "elevenlabs"
    voice_id: str | None = None
    knowledge_base_id: UUID | None = None
    config: dict = {}


class AgentUpdate(BaseModel):
    name: str | None = None
    instructions: str | None = None
    greeting: str | None = None
    llm_provider: str | None = None
    llm_model: str | None = None
    stt_provider: str | None = None
    tts_provider: str | None = None
    voice_id: str | None = None
    knowledge_base_id: UUID | None = None
    config: dict | None = None


class AgentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    organization_id: UUID
    name: str
    instructions: str
    greeting: str | None
    llm_provider: str
    llm_model: str
    stt_provider: str
    tts_provider: str
    voice_id: str | None
    knowledge_base_id: UUID | None
    config: dict


# ---------- Knowledge bases ----------


class KnowledgeBaseCreate(BaseModel):
    name: str
    embedding_provider: str = "openai"
    embedding_model: str = "text-embedding-3-small"
    chunk_strategy: ChunkStrategy = ChunkStrategy.RECURSIVE
    chunk_size: int = 512


class KnowledgeBaseUpdate(BaseModel):
    name: str | None = None
    embedding_provider: str | None = None
    embedding_model: str | None = None
    chunk_strategy: ChunkStrategy | None = None
    chunk_size: int | None = None


class KnowledgeBaseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    organization_id: UUID
    name: str
    embedding_provider: str
    embedding_model: str
    chunk_strategy: ChunkStrategy
    chunk_size: int
    qdrant_collection: str
    document_count: int = 0


# ---------- Documents ----------


class DocumentCreate(BaseModel):
    knowledge_base_id: UUID
    filename: str
    source_uri: str


class WebsiteDocumentCreate(BaseModel):
    knowledge_base_id: UUID
    url: str


class DocumentUploadUrlRequest(BaseModel):
    knowledge_base_id: UUID
    filename: str
    content_type: str = "application/octet-stream"


class DocumentUploadUrlResponse(BaseModel):
    document_id: UUID
    upload_url: str
    key: str


class DocumentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    knowledge_base_id: UUID
    organization_id: UUID
    filename: str
    source_uri: str
    status: DocumentStatus
    error: str | None
    chunk_count: int


class DocumentStatusRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    status: DocumentStatus
    error: str | None
    chunk_count: int


# ---------- Calls ----------


class CallStartRequest(BaseModel):
    agent_id: UUID
    # Ambient sound for this test call: "office" | "cafe" | "city" | "off". Carried to the
    # worker on room metadata; None/"off" means silent.
    background_sound: str | None = None


class CallStartResponse(BaseModel):
    room: str
    token: str
    url: str
    conversation_id: UUID


class MessageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    role: MessageRole
    content: str
    tool_call_id: str | None
    created_at: datetime


class CallRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    organization_id: UUID
    agent_id: UUID
    room_name: str
    status: CallStatus
    started_at: datetime
    ended_at: datetime | None
    duration_seconds: int | None
    # Presigned GET URL for the call recording, populated by the route from the stored
    # S3 key (recording_url). Null when no recording exists.
    audio_url: str | None = None
    messages: list[MessageRead] = []


# ---------- Search ----------


class SearchRequest(BaseModel):
    knowledge_base_id: UUID
    query: str
    top_k: int = 5


class SearchResult(BaseModel):
    text: str
    score: float
    metadata: dict = {}


# ---------- Tools (PRD §9: 4 types) ----------


class ToolDefinition(BaseModel):
    name: str
    description: str = ""
    type: Literal["http", "database", "webhook", "python"]
    config: dict = {}


# ---------- Analytics ----------


class AnalyticsResponse(BaseModel):
    total_calls: int
    total_duration_seconds: int
    average_duration_seconds: float
    period_start: datetime
    period_end: datetime
