"""Periodic per-org call-metrics rollup (Celery task → async service code)."""

import asyncio
from datetime import UTC, datetime, timedelta

from openvapi_db.session import get_engine, get_sessionmaker

from .celery_app import celery_app


async def _aggregate(org_id: str) -> dict:
    from openvapi_analytics.sql_aggregator import SqlMetricsAggregator

    since = datetime.now(UTC) - timedelta(days=30)
    # Pass the sessionmaker factory — the aggregator opens its own session.
    aggregator = SqlMetricsAggregator(get_sessionmaker())
    return await aggregator.call_summary(org_id, since)


@celery_app.task(name="openvapi.aggregate_call_metrics")
def aggregate_call_metrics(org_id: str) -> dict:
    try:
        summary = asyncio.run(_aggregate(org_id))
        return {"org_id": org_id, **summary}
    finally:
        asyncio.run(get_engine().dispose())
        get_engine.cache_clear()
        get_sessionmaker.cache_clear()
