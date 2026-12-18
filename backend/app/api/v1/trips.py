from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Response
from sqlalchemy import select

from app.api.deps import DB, ProfiledUser, User
from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.db import get_sessionmaker
from app.integrations import weather as weather_api
from app.integrations.ai import AIError, AIProvider, get_ai
from app.models import ChatMessage, TripStatus
from app.schemas import (
    ChatReply,
    DayOut,
    ItemInput,
    ItemOut,
    ItemPatch,
    MessageIn,
    MessageOut,
    Page,
    RegenerateDayIn,
    ReorderIn,
    ShareOut,
    TripCreate,
    TripOut,
    TripSummary,
    TripUpdate,
    WeatherOut,
)
from app.services import generation, rate_limit
from app.services import trips as svc

router = APIRouter(prefix="/trips", tags=["trips"])
AI = Annotated[AIProvider, Depends(get_ai)]
Conf = Annotated[Settings, Depends(get_settings)]


@router.get("", response_model=Page[TripSummary])
async def list_trips(
    user: User,
    db: DB,
    when: Literal["upcoming", "past"] | None = None,
    status: Literal["draft", "generating", "ready", "failed"] | None = None,
    sort: Literal["start_date", "-start_date", "created_at", "-created_at"] = "-created_at",
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    items, total = await svc.list_trips(
        db, user.id, when=when, status=status, sort=sort, limit=limit, offset=offset
    )
    return {"items": items, "total": total}


@router.post("", response_model=TripOut, status_code=201)
async def create_trip(body: TripCreate, user: ProfiledUser, db: DB):
    return await svc.create_trip(db, user.id, body)


@router.get("/{trip_id}", response_model=TripOut)
async def get_trip(trip_id: UUID, user: User, db: DB):
    return await svc.get_trip(db, user.id, trip_id)


@router.patch("/{trip_id}", response_model=TripOut)
async def update_trip(trip_id: UUID, body: TripUpdate, user: User, db: DB):
    return await svc.update_trip(db, user.id, trip_id, body)


@router.delete("/{trip_id}", status_code=204, response_class=Response)
async def delete_trip(trip_id: UUID, user: User, db: DB):
    await svc.delete_trip(db, user.id, trip_id)


# --- AI ---------------------------------------------------------------------------------------------
@router.post("/{trip_id}/roadmap", response_model=TripOut)
async def roadmap(trip_id: UUID, body: RegenerateDayIn, user: ProfiledUser, db: DB, ai: AI, conf: Conf):
    """Create (or, with instructions, revise) the trip outline the full itinerary will follow."""
    trip = await svc.get_trip(db, user.id, trip_id)
    if trip.status == TripStatus.generating:
        raise AppError(409, "conflict", "This trip is being generated.")
    await rate_limit.consume(db, user.id, "generate", conf.rate_generate_per_hour)
    await db.commit()  # the attempt counts even if the AI call fails
    try:
        await generation.make_roadmap(ai, trip, body.instructions)
    except AIError as e:
        raise generation.ai_error_to_http(e) from None
    await db.commit()
    return await svc.get_trip(db, user.id, trip_id)


@router.post("/{trip_id}/generate", response_model=TripOut, status_code=202)
async def generate(trip_id: UUID, user: ProfiledUser, db: DB, ai: AI, conf: Conf, tasks: BackgroundTasks):
    trip = await svc.get_trip(db, user.id, trip_id, lock=True)
    generation.start_generation(trip)
    await rate_limit.consume(db, user.id, "generate", conf.rate_generate_per_hour)
    await db.commit()
    # ponytail: in-process background task; move to a job queue (arq/Celery) when running several workers.
    tasks.add_task(generation.run_generation, get_sessionmaker(), ai, trip.id)
    return trip


@router.post("/{trip_id}/days/{day_number}/regenerate", response_model=DayOut)
async def regenerate_day(
    trip_id: UUID, day_number: int, body: RegenerateDayIn, user: ProfiledUser, db: DB, ai: AI, conf: Conf
):
    trip = await svc.get_trip(db, user.id, trip_id)
    day = svc._day(trip, day_number)
    await rate_limit.consume(db, user.id, "generate", conf.rate_generate_per_hour)
    await db.commit()  # the attempt counts even if the AI call fails
    try:
        await generation.regenerate_day(ai, trip, day, body.instructions)
    except AIError as e:
        raise generation.ai_error_to_http(e) from None
    await db.commit()
    return day


@router.post("/{trip_id}/packing", response_model=TripOut)
async def refresh_packing(trip_id: UUID, user: ProfiledUser, db: DB, ai: AI, conf: Conf):
    trip = await svc.get_trip(db, user.id, trip_id)
    await rate_limit.consume(db, user.id, "generate", conf.rate_generate_per_hour)
    await db.commit()  # the attempt counts even if the AI call fails
    try:
        await generation.refresh_packing(ai, trip)
    except AIError as e:
        raise generation.ai_error_to_http(e) from None
    await db.commit()
    return trip


# --- Items ------------------------------------------------------------------------------------------
@router.post("/{trip_id}/days/{day_number}/items", response_model=ItemOut, status_code=201)
async def add_item(trip_id: UUID, day_number: int, body: ItemInput, user: User, db: DB):
    return await svc.add_item(db, user.id, trip_id, day_number, body)


@router.patch("/{trip_id}/items/{item_id}", response_model=ItemOut)
async def update_item(trip_id: UUID, item_id: UUID, body: ItemPatch, user: User, db: DB):
    return await svc.update_item(db, user.id, trip_id, item_id, body)


@router.delete("/{trip_id}/items/{item_id}", status_code=204, response_class=Response)
async def remove_item(trip_id: UUID, item_id: UUID, user: User, db: DB):
    await svc.remove_item(db, user.id, trip_id, item_id)


@router.put("/{trip_id}/days/{day_number}/order", response_model=DayOut)
async def reorder(trip_id: UUID, day_number: int, body: ReorderIn, user: User, db: DB):
    return await svc.reorder(db, user.id, trip_id, day_number, body.item_ids)


# --- Sharing ----------------------------------------------------------------------------------------
@router.post("/{trip_id}/share", response_model=ShareOut)
async def share(trip_id: UUID, user: User, db: DB):
    return {"share_token": await svc.share(db, user.id, trip_id)}


@router.delete("/{trip_id}/share", status_code=204, response_class=Response)
async def unshare(trip_id: UUID, user: User, db: DB):
    await svc.unshare(db, user.id, trip_id)


# --- Chat & weather ---------------------------------------------------------------------------------
@router.get("/{trip_id}/messages", response_model=list[MessageOut])
async def messages(trip_id: UUID, user: User, db: DB, limit: Annotated[int, Query(ge=1, le=200)] = 50):
    await svc.get_trip(db, user.id, trip_id)  # ownership
    rows = await db.scalars(
        select(ChatMessage)
        .where(ChatMessage.trip_id == trip_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(limit)
    )
    return list(reversed(list(rows)))


@router.post("/{trip_id}/messages", response_model=ChatReply, status_code=201)
async def send_message(trip_id: UUID, body: MessageIn, user: ProfiledUser, db: DB, ai: AI, conf: Conf):
    trip = await svc.get_trip(db, user.id, trip_id)
    await rate_limit.consume(db, user.id, "chat", conf.rate_chat_per_hour)
    await db.commit()
    try:
        u, a = await generation.chat(db, ai, user.id, trip, body.content)
    except AIError as e:
        raise generation.ai_error_to_http(e) from None
    return {"user": u, "assistant": a}


@router.get("/{trip_id}/weather", response_model=WeatherOut)
async def weather(trip_id: UUID, user: User, db: DB):
    trip = await svc.get_trip(db, user.id, trip_id)
    if trip.dest_lat is None or trip.dest_lng is None:
        return {"available": False, "reason": "no_location"}
    return await weather_api.forecast(trip.dest_lat, trip.dest_lng, trip.start_date, trip.end_date)
