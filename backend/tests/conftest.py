"""Test harness: a real PostgreSQL 16 (pgserver, no Docker), Alembic migrations, real JWT verification
(HS256 test secret), and a fake AI provider. Tests never call external services."""

import os
import re
import tempfile
import time
import uuid
from collections.abc import Callable

import jwt
import pgserver
import pytest
from alembic.config import Config
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from alembic import command

_pgdir = tempfile.mkdtemp(prefix="travelingo-test-pg-")
_srv = pgserver.get_server(_pgdir, cleanup_mode="stop")
_srv.psql("CREATE SCHEMA IF NOT EXISTS auth; CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY);")
DB_URL = _srv.get_uri().replace("postgresql://", "postgresql+asyncpg://")

SUPABASE_URL = "https://test-project.supabase.co"
JWT_SECRET = "test-secret-" + "x" * 32
os.environ.update(
    DATABASE_URL=DB_URL,
    SUPABASE_URL=SUPABASE_URL,
    SUPABASE_JWT_SECRET=JWT_SECRET,
    ANTHROPIC_API_KEY="test-key",  # get_ai is overridden; the key only flips ai_configured
    RATE_GENERATE_PER_HOUR="5",
    RATE_CHAT_PER_HOUR="5",
)

from app.core.config import Settings, get_settings  # noqa: E402

Settings.model_config["env_file"] = None  # never read the developer's real .env (keys, live Supabase)

from app.db import get_engine  # noqa: E402
from app.integrations.ai import get_ai  # noqa: E402
from app.integrations.ai.schemas import (  # noqa: E402
    GeneratedDay,
    GeneratedItem,
    GeneratedItinerary,
    GeneratedPacking,
    GeneratedRoadmap,
    PackingGroup,
    PackingItem,
    RoadmapDay,
    RoadmapLeg,
)
from app.main import create_app  # noqa: E402

TABLES = "itinerary_items, trip_days, chat_messages, conversations, ai_usage, saved_destinations, trips, profiles"


@pytest.fixture(autouse=True)
def no_cover_lookup(monkeypatch):
    """Cover photos come from Wikipedia; tests stay offline."""

    async def none(_q: str) -> None:
        return None

    monkeypatch.setattr("app.services.trips.lead_image", none)
    monkeypatch.setattr("app.services.generation.lead_image", none)

    async def no_forecast(*_a) -> dict:
        return {"available": True, "days": [{"t_max": 5, "t_min": -8, "precip_mm": 2, "code": 71}]}

    monkeypatch.setattr("app.services.generation.weather_api.forecast", no_forecast)


@pytest.fixture(scope="session", autouse=True)
def migrated():
    cfg = Config("alembic.ini")
    cfg.attributes["url"] = DB_URL
    command.upgrade(cfg, "head")
    yield
    _srv.cleanup()


# --- AI fake ---------------------------------------------------------------------------------------
def make_day(n: int, *, items: int = 3, bad_times: bool = False) -> GeneratedDay:
    stops = [
        GeneratedItem(
            kind=["attraction", "restaurant", "activity"][i % 3],
            title=f"Stop {n}.{i}",
            description="A nice place",
            start_time=f"{9 + i * 2:02d}:00" if not bad_times else "9am",
            end_time=f"{10 + i * 2:02d}:30",
            location_name="Old town",
            lat=35.0 + i * 0.01,
            lng=135.7 + i * 0.01,
            est_cost=10.0 * (i + 1),
        )
        for i in range(items)
    ]
    return GeneratedDay(day_number=n, title=f"Day {n} theme", summary="Summary", items=stops)


def make_plan(n_days: int, **kw) -> GeneratedItinerary:
    return GeneratedItinerary(
        title="Test trip",
        summary="A test itinerary",
        dest_lat=35.0,
        dest_lng=135.7,
        days=[make_day(i + 1, **kw) for i in range(n_days)],
        accommodation_per_night=100,
        other_costs=50,
        budget_notes="Estimates",
        tips=["Tip one", "Tip two"],
    )


class FakeAI:
    def __init__(self):
        self.plans: list[Callable[[int], GeneratedItinerary]] = []  # queued responses; default valid
        self.calls: list[str] = []
        self.packing_briefs: list[str] = []

    async def generate_itinerary(self, brief, feedback=None):
        self.calls.append(feedback or "first")
        n = int(re.search(r"\((\d+) days", brief).group(1))
        return (self.plans.pop(0) if self.plans else make_plan)(n)

    async def generate_roadmap(self, brief, feedback=None):
        self.calls.append("roadmap:" + (feedback or "first"))
        n = int(re.search(r"\((\d+) days", brief).group(1))
        leg = RoadmapLeg(from_place="A", to_place="B", mode="Bus", duration="5 h", est_cost=40, notes=None)
        return GeneratedRoadmap(
            summary="Loop.",
            outbound=leg,
            days=[
                RoadmapDay(day_number=i, title=f"D{i}", base="Town", highlights=["x"])
                for i in range(1, n + 1)
            ],
            return_leg=leg,
        )

    async def regenerate_day(self, brief, day_context, feedback=None):
        n = int(re.search(r"Return day_number (\d+)", day_context).group(1))
        day = make_day(n, items=2)
        day.title = "Regenerated"
        return day

    async def generate_packing(self, brief):
        self.packing_briefs.append(brief)
        jacket = PackingItem(
            name="Jacket", quantity=1, unit="piece", per_person=True, essential=True, bag="wear", note="Cold nights"
        )
        return GeneratedPacking(packing_list=[PackingGroup(category="Clothing", items=[jacket])])

    async def chat(self, context, history):
        return f"echo: {history[-1].content} (turns={len(history)}, trip={context is not None})"


@pytest.fixture
def ai() -> FakeAI:
    return FakeAI()


@pytest.fixture
async def client(ai):
    app = create_app()
    app.dependency_overrides[get_ai] = lambda: ai
    async with get_engine().begin() as conn:
        await conn.execute(text(f"TRUNCATE {TABLES} CASCADE"))
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


# --- Auth -------------------------------------------------------------------------------------------
def token(
    sub: str, *, exp_in: int = 3600, aud: str = "authenticated", secret: str = JWT_SECRET, **claims
) -> str:
    now = int(time.time())
    payload = {
        "sub": sub,
        "aud": aud,
        "iss": f"{SUPABASE_URL}/auth/v1",
        "iat": now,
        "exp": now + exp_in,
        "email": f"{sub[:8]}@example.com",
        "user_metadata": {"full_name": "Test User"},
        **claims,
    }
    return jwt.encode(payload, secret, algorithm="HS256")


@pytest.fixture
async def make_user():
    async def _make() -> dict[str, str]:
        uid = str(uuid.uuid4())
        async with get_engine().begin() as conn:
            await conn.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": uid})
        return {"Authorization": f"Bearer {token(uid)}"}

    return _make


@pytest.fixture
async def alice(make_user):
    return await make_user()


@pytest.fixture
async def bob(make_user):
    return await make_user()


TRIP = {
    "destination": "Kyoto, Japan",
    "start_date": "2030-04-01",
    "end_date": "2030-04-03",
    "travelers": 2,
    "budget_amount": 2000,
    "currency": "USD",
    "travel_style": "balanced",
    "pace": "moderate",
}


@pytest.fixture
def settings():
    return get_settings()
