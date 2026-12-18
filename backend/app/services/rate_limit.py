from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models import AiUsage


async def consume(db: AsyncSession, user_id: UUID, kind: str, per_hour: int) -> None:
    """DB-backed sliding-hour limit: correct across workers, no Redis.
    ponytail: count-then-insert can admit one extra request under a race; fine for a cost cap."""
    since = datetime.now(UTC) - timedelta(hours=1)
    used = await db.scalar(
        select(func.count())
        .select_from(AiUsage)
        .where(AiUsage.user_id == user_id, AiUsage.kind == kind, AiUsage.created_at > since)
    )
    if (used or 0) >= per_hour:
        oldest = await db.scalar(
            select(func.min(AiUsage.created_at)).where(
                AiUsage.user_id == user_id, AiUsage.kind == kind, AiUsage.created_at > since
            )
        )
        retry = max(int(((oldest or since) + timedelta(hours=1) - datetime.now(UTC)).total_seconds()), 1)
        raise AppError(
            429,
            "rate_limited",
            "You've hit the hourly AI limit. Try again later.",
            {"Retry-After": str(retry)},
        )
    db.add(AiUsage(user_id=user_id, kind=kind))
    await db.flush()
