import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy import (
    Enum as SAEnum,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, TimestampMixin, uuid_pk
from .enums import CallStatus, ChunkStrategy, DocumentStatus, MessageRole, UserRole


def _enum_values(enum_cls: type[enum.Enum]) -> list[str]:
    """Use each member's .value (lowercase, matches API JSON) as the PG enum label,
    not its .name (the SQLAlchemy default). Keeps DB ↔ API serialization aligned."""
    return [str(member.value) for member in enum_cls]


class Organization(Base, TimestampMixin):
    __tablename__ = "organizations"

    id: Mapped[uuid.UUID] = uuid_pk()
    name: Mapped[str] = mapped_column(String(255), nullable=False)

    users: Mapped[list["User"]] = relationship(
        back_populates="organization", lazy="selectin"
    )
    agents: Mapped[list["Agent"]] = relationship(
        back_populates="organization", lazy="selectin"
    )
    knowledge_bases: Mapped[list["KnowledgeBase"]] = relationship(
        back_populates="organization", lazy="selectin"
    )


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = uuid_pk()
    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
    )
    email: Mapped[str] = mapped_column(String(320), nullable=False, unique=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        SAEnum(UserRole, name="user_role", values_callable=_enum_values),
        nullable=False,
        server_default=UserRole.OWNER.value,
    )

    organization: Mapped["Organization"] = relationship(
        back_populates="users", lazy="selectin"
    )

    __table_args__ = (Index("ix_users_organization_id", "organization_id"),)


class Agent(Base, TimestampMixin):
    __tablename__ = "agents"

    id: Mapped[uuid.UUID] = uuid_pk()
    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    instructions: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # First thing the agent speaks when a call connects (VAPI-style greeting). Null = no
    # greeting; the agent waits for the caller to speak first.
    greeting: Mapped[str | None] = mapped_column(Text, nullable=True)

    llm_provider: Mapped[str] = mapped_column(
        String(64), nullable=False, server_default="openai"
    )
    llm_model: Mapped[str] = mapped_column(
        String(128), nullable=False, server_default="gpt-4.1-mini"
    )
    stt_provider: Mapped[str] = mapped_column(
        String(64), nullable=False, server_default="deepgram"
    )
    tts_provider: Mapped[str] = mapped_column(
        String(64), nullable=False, server_default="elevenlabs"
    )
    voice_id: Mapped[str | None] = mapped_column(String(128), nullable=True)

    knowledge_base_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("knowledge_bases.id", ondelete="SET NULL"),
        nullable=True,
    )
    config: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default="{}"
    )

    organization: Mapped["Organization"] = relationship(
        back_populates="agents", lazy="selectin"
    )
    knowledge_base: Mapped["KnowledgeBase | None"] = relationship(
        back_populates="agents", lazy="selectin"
    )
    conversations: Mapped[list["Conversation"]] = relationship(
        back_populates="agent", lazy="selectin"
    )

    __table_args__ = (Index("ix_agents_organization_id", "organization_id"),)


class KnowledgeBase(Base, TimestampMixin):
    __tablename__ = "knowledge_bases"

    id: Mapped[uuid.UUID] = uuid_pk()
    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    embedding_provider: Mapped[str] = mapped_column(
        String(64), nullable=False, server_default="openai"
    )
    embedding_model: Mapped[str] = mapped_column(
        String(128), nullable=False, server_default="text-embedding-3-small"
    )
    chunk_strategy: Mapped[ChunkStrategy] = mapped_column(
        SAEnum(ChunkStrategy, name="chunk_strategy", values_callable=_enum_values),
        nullable=False,
        server_default=ChunkStrategy.RECURSIVE.value,
    )
    chunk_size: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default="512"
    )
    qdrant_collection: Mapped[str] = mapped_column(String(255), nullable=False)

    organization: Mapped["Organization"] = relationship(
        back_populates="knowledge_bases", lazy="selectin"
    )
    agents: Mapped[list["Agent"]] = relationship(
        back_populates="knowledge_base", lazy="selectin"
    )
    documents: Mapped[list["Document"]] = relationship(
        back_populates="knowledge_base",
        lazy="selectin",
        # documents.knowledge_base_id is NOT NULL with ON DELETE CASCADE; let the DB
        # cascade the delete instead of the ORM trying to null the FK (which violates
        # the constraint). passive_deletes=True suppresses that nullifying UPDATE.
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    __table_args__ = (Index("ix_knowledge_bases_organization_id", "organization_id"),)


class Document(Base, TimestampMixin):
    __tablename__ = "documents"

    id: Mapped[uuid.UUID] = uuid_pk()
    knowledge_base_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"),
        nullable=False,
    )
    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
    )
    filename: Mapped[str] = mapped_column(String(512), nullable=False)
    source_uri: Mapped[str] = mapped_column(String(2048), nullable=False)
    status: Mapped[DocumentStatus] = mapped_column(
        SAEnum(DocumentStatus, name="document_status", values_callable=_enum_values),
        nullable=False,
        server_default=DocumentStatus.PENDING.value,
    )
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    chunk_count: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default="0"
    )

    knowledge_base: Mapped["KnowledgeBase"] = relationship(
        back_populates="documents", lazy="selectin"
    )

    __table_args__ = (
        Index("ix_documents_organization_id", "organization_id"),
        Index("ix_documents_knowledge_base_id_status", "knowledge_base_id", "status"),
    )


class Conversation(Base, TimestampMixin):
    __tablename__ = "conversations"

    id: Mapped[uuid.UUID] = uuid_pk()
    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
    )
    agent_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("agents.id", ondelete="CASCADE"),
        nullable=False,
    )
    room_name: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[CallStatus] = mapped_column(
        SAEnum(CallStatus, name="call_status", values_callable=_enum_values),
        nullable=False,
        server_default=CallStatus.ACTIVE.value,
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    ended_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # S3/MinIO object key for the call recording (e.g. "recordings/<id>.mp3"). The API
    # presigns this on read; null until the worker uploads on call shutdown.
    recording_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    meta: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default="{}"
    )

    agent: Mapped["Agent"] = relationship(
        back_populates="conversations", lazy="selectin"
    )
    messages: Mapped[list["Message"]] = relationship(
        back_populates="conversation", lazy="selectin", order_by="Message.created_at"
    )

    __table_args__ = (Index("ix_conversations_organization_id", "organization_id"),)


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[uuid.UUID] = uuid_pk()
    conversation_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("conversations.id", ondelete="CASCADE"),
        nullable=False,
    )
    role: Mapped[MessageRole] = mapped_column(
        SAEnum(MessageRole, name="message_role", values_callable=_enum_values),
        nullable=False,
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    tool_call_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    conversation: Mapped["Conversation"] = relationship(
        back_populates="messages", lazy="selectin"
    )

    __table_args__ = (
        Index("ix_messages_conversation_id_created_at", "conversation_id", "created_at"),
    )
