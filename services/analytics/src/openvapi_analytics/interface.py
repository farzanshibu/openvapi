from datetime import datetime
from typing import Protocol, runtime_checkable


@runtime_checkable
class MetricsAggregator(Protocol):
    """Aggregates call metrics (SQL rollups over conversations/messages)."""

    async def call_summary(self, org_id: str, since: datetime) -> dict: ...
