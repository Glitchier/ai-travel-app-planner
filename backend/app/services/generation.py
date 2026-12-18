"""AI itinerary generation: brief building, semantic validation, persistence."""

import json
import logging
import re
from datetime import UTC, datetime, time, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from sqlalchemy.orm import selectinload

from app.core.errors import AppError
from app.integrations import weather as weather_api
from app.integrations.ai import AIError, AIProvider, ChatTurn
from app.integrations.ai.schemas import (
    GeneratedDay,
    GeneratedItem,
    GeneratedItinerary,
    GeneratedRoadmap,
    PackingGroup,
)
from app.integrations.wiki_image import lead_image
from app.models import ChatMessage, ChatRole, Conversation, ItemKind, ItineraryItem, Trip, TripDay, TripStatus
from app.services.budget import compute_budget

log = logging.getLogger("app.generation")
HHMM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
COORD_RADIUS_DEG = 3.0  # stops further than this from the destination centre are treated as bad coordinates


def trip_brief(trip: Trip) -> str:
    n = (trip.end_date - trip.start_date).days + 1
    lines = [
        f"Destination: {trip.destination}",
        f"Travelling from: {trip.origin or 'not specified'}",
        f"Dates: {trip.start_date.isoformat()} to {trip.end_date.isoformat()} ({n} days; day 1 is {trip.start_date:%A})",
        f"Travellers: {trip.travelers}",
        f"Total budget: {f'{trip.budget_amount} {trip.currency}' if trip.budget_amount else 'flexible'} (currency for all costs: {trip.currency})",
        f"Travel style: {trip.travel_style}; pace: {trip.pace}",
        f"Accommodation preference: {trip.accommodation or 'no preference'}",
        f"Getting around: {trip.transport or 'no preference'}",
        f"<requirements>{trip.special_requirements or 'none'}</requirements>",
    ]
    if trip.origin and trip.round_trip:
        lines.insert(2, f"Return journey: yes, plan the trip back to {trip.origin} at the end")
    return "\n".join(lines)


def _with_roadmap(trip: Trip) -> str:
    brief = trip_brief(trip)
    return (
        f"{brief}\n<roadmap>{json.dumps(trip.roadmap, ensure_ascii=False)}</roadmap>"
        if trip.roadmap
        else brief
    )


def _parse_time(s: str | None) -> time | None:
    return time.fromisoformat(s) if s and HHMM.match(s) else None


def _day_problems(day: GeneratedDay) -> list[str]:
    problems = []
    if not 1 <= len(day.items) <= 15:
        problems.append(f"day {day.day_number} has {len(day.items)} stops (expected 1-15)")
    prev = None
    for it in day.items:
        for label, t in (("start", it.start_time), ("end", it.end_time)):
            if t and not HHMM.match(t):
                problems.append(f"day {day.day_number} '{it.title}' {label}_time {t!r} is not HH:MM")
        st, en = _parse_time(it.start_time), _parse_time(it.end_time)
        if st and en and en < st:
            problems.append(f"day {day.day_number} '{it.title}' ends before it starts")
        if st and prev and st < prev:
            problems.append(f"day {day.day_number} stops are not in time order at '{it.title}'")
        prev = st or prev
        if it.est_cost is not None and it.est_cost < 0:
            problems.append(f"day {day.day_number} '{it.title}' has a negative cost")
    return problems


def validate_itinerary(plan: GeneratedItinerary, n_days: int) -> list[str]:
    problems = []
    numbers = [d.day_number for d in plan.days]
    if numbers != list(range(1, n_days + 1)):
        problems.append(f"expected days numbered 1..{n_days}, got {numbers}")
    for d in plan.days:
        problems += _day_problems(d)
    if plan.accommodation_per_night < 0 or plan.other_costs < 0:
        problems.append("budget figures must be >= 0")
    if not (-90 <= plan.dest_lat <= 90 and -180 <= plan.dest_lng <= 180):
        problems.append("dest_lat/dest_lng out of range")
    return problems


def _to_item(it: GeneratedItem, pos: int, center: tuple[float, float] | None) -> ItineraryItem:
    lat, lng = it.lat, it.lng
    if lat is None or lng is None or not (-90 <= lat <= 90 and -180 <= lng <= 180):
        lat = lng = None
    elif center and (abs(lat - center[0]) > COORD_RADIUS_DEG or abs(lng - center[1]) > COORD_RADIUS_DEG):
        lat = lng = None  # implausible pin: better no pin than a wrong one
    kind = ItemKind(it.kind)
    return ItineraryItem(
        position=pos,
        kind=kind,
        title=it.title[:200],
        description=(it.description or None) and it.description[:2000],
        start_time=_parse_time(it.start_time),
        end_time=_parse_time(it.end_time),
        location_name=(it.location_name or None) and it.location_name[:200],
        lat=lat,
        lng=lng,
        est_cost=0
        if kind == ItemKind.lodging
        else (max(it.est_cost, 0) if it.est_cost is not None else None),
    )


def _center(trip: Trip) -> tuple[float, float] | None:
    return (trip.dest_lat, trip.dest_lng) if trip.dest_lat is not None and trip.dest_lng is not None else None


def apply_itinerary(trip: Trip, plan: GeneratedItinerary) -> None:
    if trip.dest_lat is None:  # catalogue match wins; otherwise trust the model's centre
        trip.dest_lat, trip.dest_lng = plan.dest_lat, plan.dest_lng
    center = _center(trip)
    trip.days.clear()
    for d in plan.days:
        trip.days.append(
            TripDay(
                day_number=d.day_number,
                date=trip.start_date + timedelta(days=d.day_number - 1),
                title=d.title[:200],
                summary=d.summary,
                items=[_to_item(it, i, center) for i, it in enumerate(d.items)],
            )
        )
    trip.title = plan.title[:120] or trip.title
    trip.summary = plan.summary
    trip.tips = [t for t in plan.tips if t][:8]
    trip.budget_breakdown = {
        "accommodation_per_night": round(plan.accommodation_per_night, 2),
        "other_base": round(plan.other_costs, 2),
        "notes": plan.budget_notes,
    }
    trip.budget_breakdown = compute_budget(trip)
    trip.status, trip.error_code = TripStatus.ready, None


async def generate_with_retry(ai: AIProvider, trip: Trip) -> GeneratedItinerary:
    """One corrective retry with the validation errors; then give up."""
    brief = _with_roadmap(trip)
    n_days = (trip.end_date - trip.start_date).days + 1
    feedback = None
    for _ in range(2):
        plan = await ai.generate_itinerary(brief, feedback)
        problems = validate_itinerary(plan, n_days)
        if not problems:
            return plan
        log.info("itinerary validation failed trip=%s problems=%s", trip.id, problems[:5])
        feedback = "\n".join(f"- {p}" for p in problems[:20])
    raise AIError("ai_invalid_output", "Generated itinerary failed validation twice.")


async def run_generation(
    sessionmaker: async_sessionmaker[AsyncSession], ai: AIProvider, trip_id: UUID
) -> None:
    """Background job. Uses its own session: the request's session is closed by now."""
    async with sessionmaker() as db:
        trip = await db.scalar(
            select(Trip)
            .where(Trip.id == trip_id)
            .options(selectinload(Trip.days).selectinload(TripDay.items))
        )
        if trip is None or trip.status != TripStatus.generating:
            return
        try:
            plan = await generate_with_retry(ai, trip)
            # Delete old days first: the unit of work would otherwise INSERT new rows before DELETEing old
            # ones and trip the (trip_id, day_number) unique constraint.
            trip.days.clear()
            await db.flush()
            apply_itinerary(trip, plan)
            try:  # a separate, focused call; the trip is still usable without it
                await refresh_packing(ai, trip)
            except AIError as e:
                log.warning("packing list failed trip=%s code=%s", trip_id, e.code)
            if not trip.cover_image:  # trips created before cover lookup, or when it timed out
                trip.cover_image = await lead_image(trip.destination, _center(trip))
        except AIError as e:
            log.warning("generation failed trip=%s code=%s", trip_id, e.code)
            trip.status, trip.error_code = TripStatus.failed, e.code
        except Exception:
            log.exception("generation crashed trip=%s", trip_id)
            trip.status, trip.error_code = TripStatus.failed, "internal_error"
        await db.commit()


def start_generation(trip: Trip) -> None:
    if trip.status == TripStatus.generating:
        raise AppError(409, "conflict", "This trip is already being generated.")
    trip.status, trip.error_code = TripStatus.generating, None
    trip.generation_started_at = datetime.now(UTC)


# --- Roadmap ----------------------------------------------------------------------------------------
def roadmap_problems(r: GeneratedRoadmap, n_days: int, trip: Trip) -> list[str]:
    problems = []
    if [d.day_number for d in r.days] != list(range(1, n_days + 1)):
        problems.append(f"days must be numbered 1..{n_days}, one per day")
    if trip.origin and r.outbound is None:
        problems.append("outbound journey from the origin is missing")
    if trip.origin and trip.round_trip and r.return_leg is None:
        problems.append("return journey to the origin is missing")
    for leg in (r.outbound, r.return_leg):
        if leg and leg.est_cost is not None and leg.est_cost < 0:
            problems.append("journey costs must be >= 0")
    return problems


async def make_roadmap(ai: AIProvider, trip: Trip, instructions: str | None) -> None:
    """Synchronous: a roadmap is small, so the user waits a few seconds instead of polling."""
    brief = trip_brief(trip)
    if trip.roadmap and instructions:
        brief += f"\nCurrent roadmap: {json.dumps(trip.roadmap, ensure_ascii=False)}\n<change>{instructions}</change>"
    n_days = (trip.end_date - trip.start_date).days + 1
    feedback = None
    for _ in range(2):
        r = await ai.generate_roadmap(brief, feedback)
        problems = roadmap_problems(r, n_days, trip)
        if not problems:
            break
        feedback = "\n".join(f"- {p}" for p in problems)
    else:
        raise AIError("ai_invalid_output", "Generated roadmap failed validation twice.")
    if not (trip.origin and trip.round_trip):
        r.return_leg = None
    trip.roadmap = r.model_dump()


def _packing(groups: list[PackingGroup]) -> list[dict]:
    return [
        {"category": g.category[:40], "items": [i.model_dump() for i in g.items if i.name][:12]}
        for g in groups
        if g.items
    ][:10]


async def _forecast_line(trip: Trip) -> str:
    """Real forecast summary when the trip is within the 16-day window, so the list matches the weather."""
    if trip.dest_lat is None or trip.dest_lng is None:
        return ""
    f = await weather_api.forecast(trip.dest_lat, trip.dest_lng, trip.start_date, trip.end_date)
    if not f.get("available") or not f["days"]:
        return ""
    d = f["days"]
    wet = sum(1 for x in d if x["precip_mm"] >= 1)
    return (
        f"\nForecast for the trip dates: highs {min(x['t_max'] for x in d):.0f} to {max(x['t_max'] for x in d):.0f}°C, "
        f"lows down to {min(x['t_min'] for x in d):.0f}°C, {wet} of {len(d)} days with rain or snow."
    )


async def refresh_packing(ai: AIProvider, trip: Trip) -> None:
    """Rebuild only the packing list from the trip, its planned days and the forecast."""
    plan = [{"day": d.day_number, "title": d.title, "stops": [i.title for i in d.items]} for d in trip.days]
    brief = f"{trip_brief(trip)}{await _forecast_line(trip)}\nPlanned days: {json.dumps(plan)}"
    trip.packing_list = _packing((await ai.generate_packing(brief)).packing_list)


# --- Single day -------------------------------------------------------------------------------------
async def regenerate_day(ai: AIProvider, trip: Trip, day: TripDay, instructions: str | None) -> None:
    others = [
        {"day": d.day_number, "title": d.title, "stops": [i.title for i in d.items]}
        for d in trip.days
        if d.day_number != day.day_number
    ]
    context = (
        f"Replan day {day.day_number} ({day.date:%A %d %B %Y}). Current plan for that day: "
        f"{json.dumps({'title': day.title, 'stops': [i.title for i in day.items]})}\n"
        f"Other days (avoid repeating these stops): {json.dumps(others)}\n"
        f"<change>{instructions or 'Give a fresh alternative for this day.'}</change>\n"
        f"Return day_number {day.day_number}."
    )
    brief, feedback = trip_brief(trip), None
    for _ in range(2):
        new = await ai.regenerate_day(brief, context, feedback)
        problems = _day_problems(new) + ([] if new.day_number == day.day_number else ["wrong day_number"])
        if not problems:
            break
        feedback = "; ".join(problems[:10])
    else:
        raise AIError("ai_invalid_output", "Regenerated day failed validation twice.")
    center = _center(trip)
    day.title, day.summary = new.title[:200], new.summary
    day.items.clear()
    day.items.extend(_to_item(it, i, center) for i, it in enumerate(new.items))
    trip.budget_breakdown = compute_budget(trip)


# --- Chat -------------------------------------------------------------------------------------------
HISTORY = 20


def trip_context(trip: Trip) -> str:
    days = [
        {
            "day": d.day_number,
            "date": d.date.isoformat(),
            "title": d.title,
            "stops": [
                f"{i.start_time.strftime('%H:%M') + ' ' if i.start_time else ''}{i.title}" for i in d.items
            ],
        }
        for d in trip.days
    ]
    return trip_brief(trip) + "\nItinerary: " + json.dumps(days, ensure_ascii=False)


async def chat(
    db: AsyncSession,
    ai: AIProvider,
    user_id: UUID,
    trip: Trip | None,
    content: str,
    conversation: Conversation | None = None,
) -> tuple[ChatMessage, ChatMessage]:
    """One chat turn in a trip chat (trip) or a general-assistant conversation."""
    q = select(ChatMessage).where(ChatMessage.user_id == user_id)
    q = q.where(ChatMessage.trip_id == trip.id) if trip else q.where(ChatMessage.conversation_id == conversation.id)
    recent = list(await db.scalars(q.order_by(ChatMessage.created_at.desc()).limit(HISTORY)))
    history = [ChatTurn(m.role.value, m.content) for m in reversed(recent)]
    while history and history[0].role != "user":  # API requires the first turn to be the user's
        history.pop(0)
    history.append(ChatTurn("user", content))
    reply = await ai.chat(trip_context(trip) if trip else None, history)

    where = {"trip_id": trip.id} if trip else {"conversation_id": conversation.id}
    user_msg = ChatMessage(user_id=user_id, role=ChatRole.user, content=content, **where)
    bot_msg = ChatMessage(user_id=user_id, role=ChatRole.assistant, content=reply[:8000], **where)
    if conversation:
        conversation.updated_at = func.now()
    db.add(user_msg)
    await db.flush()  # distinct clock_timestamp() so ordering is stable
    db.add(bot_msg)
    await db.commit()
    return user_msg, bot_msg


def ai_error_to_http(e: AIError) -> AppError:
    status = {"ai_rate_limited": 503, "ai_unavailable": 503}.get(e.code, 502)
    messages = {
        "ai_refused": "The AI couldn't help with this request. Try rephrasing it.",
        "ai_invalid_output": "The AI returned an incomplete answer. Please try again.",
    }
    return AppError(status, e.code, messages.get(e.code, str(e)))
