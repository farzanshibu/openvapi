"""Seed the database with a demo organization, owner user, agent and KB.

Run with: `python -m openvapi_db.seed`

Idempotent: skips creation if the demo user email already exists.
"""

import asyncio
import uuid

import bcrypt
from sqlalchemy import select

from .enums import ChunkStrategy, UserRole
from .models import Agent, KnowledgeBase, Organization, User
from .session import get_engine, get_sessionmaker

DEMO_EMAIL = "demo@openvapi.dev"
DEMO_PASSWORD = "demo12345"


def _hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


async def _seed() -> None:
    sessionmaker = get_sessionmaker()
    async with sessionmaker() as session:
        existing = await session.scalar(
            select(User).where(User.email == DEMO_EMAIL)
        )
        if existing is not None:
            print(f"[seed] user {DEMO_EMAIL} already exists; nothing to do.")
            return

        org = Organization(name="Demo Organization")
        session.add(org)
        await session.flush()

        user = User(
            organization_id=org.id,
            email=DEMO_EMAIL,
            hashed_password=_hash_password(DEMO_PASSWORD),
            role=UserRole.OWNER,
        )
        session.add(user)

        kb = KnowledgeBase(
            organization_id=org.id,
            name="Demo Knowledge Base",
            embedding_provider="openai",
            embedding_model="text-embedding-3-small",
            chunk_strategy=ChunkStrategy.RECURSIVE,
            chunk_size=512,
            qdrant_collection=f"kb_{uuid.uuid4().hex}",
        )
        session.add(kb)
        await session.flush()

        agent = Agent(
            organization_id=org.id,
            name="Demo Agent",
            instructions="You are a helpful demo voice assistant.",
            knowledge_base_id=kb.id,
        )
        session.add(agent)

        await session.commit()
        print(
            f"[seed] created org={org.id} user={DEMO_EMAIL} "
            f"agent={agent.id} kb={kb.id}"
        )

    await get_engine().dispose()


def main() -> None:
    asyncio.run(_seed())


if __name__ == "__main__":
    main()
