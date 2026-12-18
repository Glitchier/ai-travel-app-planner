"""Request/response models. Mirrored on the frontend in lib/api/types.ts and lib/schemas/trip.ts."""

from datetime import date, datetime, time
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    computed_field,
    field_serializer,
    model_validator,
)

from app.core.config import get_settings
from app.models import ChatRole, ItemKind, TripStatus

MAX_TRIP_DAYS = 21
Style = Literal["budget", "balanced", "comfort", "luxury"]
Pace = Literal["relaxed", "moderate", "packed"]
Currency = Literal["USD", "EUR", "GBP", "INR", "JPY", "AUD", "CAD"]
Str = lambda n: Annotated[str, StringConstraints(strip_whitespace=True, max_length=n)]  # noqa: E731
ReqStr = lambda n: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=n)]  # noqa: E731


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Page[T](BaseModel):
    items: list[T]
    total: int


# --- Me -------------------------------------------------------------------------------------------
class Preferences(BaseModel):
    model_config = ConfigDict(extra="forbid")
    travel_style: Style | None = None
    pace: Pace | None = None
    dietary: list[Str(60)] = Field(default_factory=list, max_length=10)
    accessibility: Str(500) | None = None
    home_city: Str(120) | None = None
    currency: Currency | None = None


class StoredPreferences(Preferences):
    """Reading back: keys from removed fields (e.g. interests) are dropped, not a 500."""

    model_config = ConfigDict(extra="ignore")


class ProfileOut(ORM):
    id: UUID
    email: str | None
    display_name: str | None
    avatar_url: str | None
    preferences: StoredPreferences
    onboarded: bool
    created_at: datetime

    @computed_field
    @property
    def is_demo(self) -> bool:
        """The shared demo login: the UI hides account deletion for it."""
        return get_settings().is_demo(self.email)


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    display_name: Str(80) | None = None
    preferences: Preferences | None = None
    onboarded: bool | None = None


# --- Trips ----------------------------------------------------------------------------------------
class TripBase(BaseModel):
    destination: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    origin: Str(120) | None = None
    start_date: date
    end_date: date
    travelers: int = Field(ge=1, le=20)
    budget_amount: float | None = Field(default=None, ge=0, le=10_000_000)
    currency: Currency = "USD"
    travel_style: Style = "balanced"
    pace: Pace = "moderate"
    accommodation: Str(120) | None = None
    transport: Str(120) | None = None
    special_requirements: Str(1000) | None = None
    round_trip: bool = False


def _check_dates(start: date | None, end: date | None) -> None:
    if start and end:
        if end < start:
            raise ValueError("end_date must be on or after start_date")
        if (end - start).days + 1 > MAX_TRIP_DAYS:
            raise ValueError(f"trips can be at most {MAX_TRIP_DAYS} days")


class TripCreate(TripBase):
    model_config = ConfigDict(extra="forbid")

    @model_validator(mode="after")
    def dates(self):
        _check_dates(self.start_date, self.end_date)
        return self


class TripUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: ReqStr(120) | None = None
    destination: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)] | None
    ) = None
    origin: Str(120) | None = None
    start_date: date | None = None
    end_date: date | None = None
    travelers: int | None = Field(default=None, ge=1, le=20)
    budget_amount: float | None = Field(default=None, ge=0, le=10_000_000)
    currency: Currency | None = None
    travel_style: Style | None = None
    pace: Pace | None = None
    accommodation: Str(120) | None = None
    transport: Str(120) | None = None
    special_requirements: Str(1000) | None = None
    round_trip: bool | None = None


class ItemOut(ORM):
    id: UUID
    position: int
    kind: ItemKind
    title: str
    description: str | None
    start_time: time | None
    end_time: time | None
    location_name: str | None
    lat: float | None
    lng: float | None
    est_cost: float | None
    notes: str | None

    @field_serializer("start_time", "end_time")
    def _hhmm(self, t: time | None) -> str | None:
        return t.strftime("%H:%M") if t else None


class ItemInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: ItemKind
    title: ReqStr(200)
    description: Str(2000) | None = None
    start_time: time | None = None
    end_time: time | None = None
    location_name: Str(200) | None = None
    est_cost: float | None = Field(default=None, ge=0, le=10_000_000)
    notes: Str(2000) | None = None


class ItemPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: ItemKind | None = None
    title: ReqStr(200) | None = None
    description: Str(2000) | None = None
    start_time: time | None = None
    end_time: time | None = None
    location_name: Str(200) | None = None
    est_cost: float | None = Field(default=None, ge=0, le=10_000_000)
    notes: Str(2000) | None = None


class ReorderIn(BaseModel):
    item_ids: list[UUID] = Field(max_length=50)


class RegenerateDayIn(BaseModel):
    instructions: Str(500) | None = None


class DayOut(ORM):
    id: UUID
    day_number: int
    date: date
    title: str
    summary: str | None
    items: list[ItemOut]


class Budget(BaseModel):
    accommodation: float
    transport: float
    food: float
    activities: float
    other: float
    total: float
    currency: str
    notes: str | None = None


class TripSummary(ORM):
    id: UUID
    title: str
    destination: str
    start_date: date
    end_date: date
    travelers: int
    status: TripStatus
    cover_image: str | None
    created_at: datetime


class PackingItem(BaseModel):
    # Fields after quantity are missing on lists generated before they existed.
    name: str
    quantity: int
    unit: str | None = None
    per_person: bool | None = None
    essential: bool | None = None
    bag: Literal["carry_on", "checked", "wear"] | None = None
    note: str | None = None


class PackingGroup(BaseModel):
    category: str
    items: list[PackingItem | str]  # str on trips generated before quantities


class TripOut(TripSummary):
    origin: str | None
    budget_amount: float | None
    currency: str
    travel_style: str
    pace: str
    accommodation: str | None
    transport: str | None
    special_requirements: str | None
    summary: str | None
    budget_breakdown: Budget | None
    tips: list[str] | None
    packing_list: list[PackingGroup] | list[str] | None  # list[str] on trips generated before categories
    dest_lat: float | None
    dest_lng: float | None
    share_token: str | None
    error_code: str | None
    round_trip: bool
    roadmap: dict | None
    days: list[DayOut]


class SharedTripOut(TripOut):
    """Public view: no share token or error internals."""

    @model_validator(mode="after")
    def _strip(self):
        self.share_token = None
        self.error_code = None
        return self


class ShareOut(BaseModel):
    share_token: str


# --- Chat -----------------------------------------------------------------------------------------
class MessageOut(ORM):
    id: UUID
    role: ChatRole
    content: str
    created_at: datetime


class MessageIn(BaseModel):
    content: ReqStr(2000)


class ChatReply(BaseModel):
    user: MessageOut
    assistant: MessageOut


class ConversationOut(ORM):
    id: UUID
    title: str
    updated_at: datetime


class AssistantMessageIn(MessageIn):
    conversation_id: UUID | None = None  # omit to start a new conversation


class AssistantReply(ChatReply):
    conversation: ConversationOut


# --- Weather --------------------------------------------------------------------------------------
class WeatherDay(BaseModel):
    date: date
    t_min: float
    t_max: float
    precip_mm: float
    code: int


class WeatherOut(BaseModel):
    available: bool
    reason: str | None = None
    days: list[WeatherDay] | None = None
