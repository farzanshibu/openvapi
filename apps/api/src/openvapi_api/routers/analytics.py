from datetime import UTC, datetime, timedelta

from fastapi import APIRouter

from ..deps import CurrentUser
from ..schemas import AnalyticsResponse

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("", response_model=AnalyticsResponse)
async def get_analytics(user: CurrentUser) -> AnalyticsResponse:
    now = datetime.now(UTC)
    since = now - timedelta(days=30)

    from openvapi_analytics.sql_aggregator import SqlMetricsAggregator
    from openvapi_db.session import get_sessionmaker

    # SqlMetricsAggregator opens its own session per call — pass the factory, not a session.
    aggregator = SqlMetricsAggregator(get_sessionmaker())
    summary = await aggregator.call_summary(str(user.organization_id), since)

    total_calls = int(summary.get("total_calls", 0))
    total_duration = int(summary.get("total_duration_seconds", 0))
    avg_duration = float(
        summary.get(
            "average_duration_seconds",
            (total_duration / total_calls) if total_calls else 0.0,
        )
    )

    return AnalyticsResponse(
        total_calls=total_calls,
        total_duration_seconds=total_duration,
        average_duration_seconds=avg_duration,
        period_start=since,
        period_end=now,
    )
