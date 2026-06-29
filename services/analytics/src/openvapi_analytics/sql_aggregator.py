from collections.abc import Callable
from datetime import datetime

from openvapi_db import Conversation
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession


class SqlMetricsAggregator:
    """Metrics aggregation over the conversations table via async SQLAlchemy."""

    def __init__(self, session_factory: Callable[[], AsyncSession]) -> None:
        self._session_factory = session_factory

    async def call_summary(self, org_id: str, since: datetime) -> dict:
        stmt = select(
            func.count(Conversation.id),
            func.coalesce(func.sum(Conversation.duration_seconds), 0),
            func.count(func.distinct(Conversation.agent_id)),
        ).where(
            Conversation.organization_id == org_id,
            Conversation.started_at >= since,
        )

        async with self._session_factory() as session:
            result = await session.execute(stmt)
            total_calls, total_duration, active_agents = result.one()

        total_calls = int(total_calls or 0)
        total_duration = int(total_duration or 0)
        active_agents = int(active_agents or 0)
        average_duration = (
            total_duration / total_calls if total_calls else 0.0
        )

        return {
            "total_calls": total_calls,
            "total_duration_seconds": total_duration,
            "average_duration_seconds": average_duration,
            "active_agents": active_agents,
        }
