import secrets
from datetime import UTC, date, datetime, timedelta
from uuid import UUID

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.core.errors import AppError, not_found
from app.integrations.wiki_image import lead_image
from app.models import ItineraryItem, Trip, TripDay, TripStatus
from app.schemas import ItemInput, ItemPatch, TripCreate, TripUpdate, _check_dates
from app.services import destinations
from app.services.budget import compute_budget

SORTS = {
    "start_date": Trip.start_date.asc(),
    "-start_date": Trip.start_date.desc(),
    "-created_at": Trip.created_at.desc(),
    "created_at": Trip.created_at.asc(),
}
_full = selectinload(Trip.days).selectinload(TripDay.items)


async def list_trips(
    db: AsyncSession,
    user_id: UUID,
    *,
    when: str | None,
    status: str | None,
    sort: str,
    limit: int,
    offset: int,
):
    q = select(Trip).where(Trip.user_id == user_id)
    today = date.today()
    if when == "upcoming":
        q = q.where(Trip.end_date >= today)
    elif when == "past":
        q = q.where(Trip.end_date < today)
    if status:
        q = q.where(Trip.status == TripStatus(status))
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    rows = await db.scalars(q.order_by(SORTS[sort], Trip.id).limit(limit).offset(offset))
    return list(rows), total or 0


async def get_trip(db: AsyncSession, user_id: UUID, trip_id: UUID, *, lock: bool = False) -> Trip:
    q = select(Trip).where(Trip.id == trip_id, Trip.user_id == user_id).options(_full)
    if lock:
        q = q.with_for_update(of=Trip)
    trip = await db.scalar(q)
    if trip is None:
        raise not_found("Trip")
    await _expire_stale_generation(db, trip)
    return trip


async def get_shared(db: AsyncSession, token: str) -> Trip:
    trip = await db.scalar(select(Trip).where(Trip.share_token == token).options(_full))
    if trip is None or trip.status != TripStatus.ready:
        raise not_found("Trip")
    return trip


async def _expire_stale_generation(db: AsyncSession, trip: Trip) -> None:
    """A worker that died mid-generation leaves 'generating' forever; surface it as failed + retry."""
    started = trip.generation_started_at
    stale = timedelta(minutes=get_settings().generation_stale_minutes)
    if trip.status == TripStatus.generating and started and datetime.now(UTC) - started > stale:
        trip.status, trip.error_code = TripStatus.failed, "timeout"
        await db.commit()


def _title(destination: str, start: date, end: date) -> str:
    n = (end - start).days + 1
    return f"{n} {'day' if n == 1 else 'days'} in {destination}"


async def create_trip(db: AsyncSession, user_id: UUID, data: TripCreate) -> Trip:
    match = destinations.match(data.destination)
    trip = Trip(
        user_id=user_id,
        title=_title(data.destination, data.start_date, data.end_date),
        cover_image=match["image"] if match else await lead_image(data.destination),
        dest_lat=match["lat"] if match else None,
        dest_lng=match["lng"] if match else None,
        **data.model_dump(),
    )
    db.add(trip)
    await db.commit()
    return await get_trip(db, user_id, trip.id)


async def update_trip(db: AsyncSession, user_id: UUID, trip_id: UUID, data: TripUpdate) -> Trip:
    trip = await get_trip(db, user_id, trip_id)
    patch = data.model_dump(exclude_unset=True)
    try:
        _check_dates(patch.get("start_date", trip.start_date), patch.get("end_date", trip.end_date))
    except ValueError as e:
        raise AppError(422, "validation_error", str(e)) from None
    dates_changed = any(k in patch and patch[k] != getattr(trip, k) for k in ("start_date", "end_date"))
    shape = ("start_date", "end_date", "destination", "origin", "round_trip")
    if any(k in patch and patch[k] != getattr(trip, k) for k in shape):
        trip.roadmap = None  # the outline no longer matches the trip
    for k, v in patch.items():
        setattr(trip, k, v)
    if dates_changed and trip.days:
        # The day-by-day plan no longer matches the calendar: keep the trip, require regeneration.
        trip.days.clear()
        trip.status, trip.budget_breakdown = TripStatus.draft, None
    trip.budget_breakdown = compute_budget(trip)
    await db.commit()
    return await get_trip(db, user_id, trip_id)


async def delete_trip(db: AsyncSession, user_id: UUID, trip_id: UUID) -> None:
    res = await db.execute(delete(Trip).where(Trip.id == trip_id, Trip.user_id == user_id))
    if res.rowcount == 0:  # type: ignore[attr-defined]
        raise not_found("Trip")
    await db.commit()


async def share(db: AsyncSession, user_id: UUID, trip_id: UUID) -> str:
    trip = await get_trip(db, user_id, trip_id)
    if trip.status != TripStatus.ready:
        raise AppError(409, "conflict", "Only generated trips can be shared.")
    if not trip.share_token:
        trip.share_token = secrets.token_urlsafe(32)
        await db.commit()
    return trip.share_token


async def unshare(db: AsyncSession, user_id: UUID, trip_id: UUID) -> None:
    res = await db.execute(
        update(Trip).where(Trip.id == trip_id, Trip.user_id == user_id).values(share_token=None)
    )
    if res.rowcount == 0:  # type: ignore[attr-defined]
        raise not_found("Trip")
    await db.commit()


# --- Items ------------------------------------------------------------------------------------------
def _day(trip: Trip, day_number: int) -> TripDay:
    day = next((d for d in trip.days if d.day_number == day_number), None)
    if day is None:
        raise not_found("Day")
    return day


def _item(trip: Trip, item_id: UUID) -> tuple[TripDay, ItineraryItem]:
    for d in trip.days:
        for i in d.items:
            if i.id == item_id:
                return d, i
    raise not_found("Item")


def _check_times(start, end) -> None:
    if start and end and end < start:
        raise AppError(422, "validation_error", "End time must be after start time.")


async def _save(db: AsyncSession, trip: Trip) -> None:
    trip.budget_breakdown = compute_budget(trip)
    await db.commit()


async def add_item(
    db: AsyncSession, user_id: UUID, trip_id: UUID, day_number: int, data: ItemInput
) -> ItineraryItem:
    trip = await get_trip(db, user_id, trip_id, lock=True)
    day = _day(trip, day_number)
    if len(day.items) >= 30:
        raise AppError(409, "conflict", "A day can have at most 30 stops.")
    _check_times(data.start_time, data.end_time)
    item = ItineraryItem(position=len(day.items), **data.model_dump())
    day.items.append(item)
    await _save(db, trip)
    return item


async def update_item(
    db: AsyncSession, user_id: UUID, trip_id: UUID, item_id: UUID, data: ItemPatch
) -> ItineraryItem:
    trip = await get_trip(db, user_id, trip_id)
    _, item = _item(trip, item_id)
    patch = data.model_dump(exclude_unset=True)
    if patch.get("title", "") is None or patch.get("kind", "") is None:
        raise AppError(422, "validation_error", "Title and type can't be empty.")
    _check_times(patch.get("start_time", item.start_time), patch.get("end_time", item.end_time))
    for k, v in patch.items():
        setattr(item, k, v)
    await _save(db, trip)
    return item


async def remove_item(db: AsyncSession, user_id: UUID, trip_id: UUID, item_id: UUID) -> None:
    trip = await get_trip(db, user_id, trip_id, lock=True)
    day, item = _item(trip, item_id)
    day.items.remove(item)
    for pos, i in enumerate(day.items):
        i.position = pos
    await _save(db, trip)


async def reorder(
    db: AsyncSession, user_id: UUID, trip_id: UUID, day_number: int, ids: list[UUID]
) -> TripDay:
    trip = await get_trip(db, user_id, trip_id, lock=True)
    day = _day(trip, day_number)
    by_id = {i.id: i for i in day.items}
    if len(ids) != len(by_id) or set(ids) != set(by_id):
        raise AppError(422, "validation_error", "item_ids must list exactly this day's items.")
    for pos, iid in enumerate(ids):
        by_id[iid].position = pos
    day.items.sort(key=lambda i: i.position)
    await db.commit()
    return day
