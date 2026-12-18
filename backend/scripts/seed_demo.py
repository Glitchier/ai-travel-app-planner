"""Create (or reset) the demo account and fill it with sample trips.

    cd backend
    DEMO_EMAIL=demo@example.com DEMO_PASSWORD='...' uv run python -m scripts.seed_demo

Uses DATABASE_URL, SUPABASE_URL and SUPABASE_SECRET_KEY from backend/.env. Safe to re-run: it resets the
password and replaces the account's trips, chats and saved destinations with the sample data.
"""

import asyncio
import json
import os
import secrets
import sys
from datetime import date, timedelta
from pathlib import Path
from uuid import UUID

import httpx
from sqlalchemy import delete, text
from sqlalchemy.dialects.postgresql import insert

from app.core.config import get_settings
from app.db import get_sessionmaker
from app.integrations.ai.schemas import GeneratedItinerary, GeneratedRoadmap, PackingGroup
from app.models import Conversation, Profile, SavedDestination, Trip, TripStatus
from app.services import destinations
from app.services.generation import _packing, apply_itinerary

DATA = json.loads((Path(__file__).parent / "demo_data.json").read_text(encoding="utf-8"))


async def upsert_auth_user(db, email: str, password: str) -> UUID:
    s = get_settings()
    if not (s.supabase_url and s.supabase_secret_key):
        sys.exit("SUPABASE_URL and SUPABASE_SECRET_KEY must be set in backend/.env")
    key = s.supabase_secret_key.get_secret_value()
    body = {"email": email, "password": password, "email_confirm": True, "user_metadata": {"full_name": "Demo Traveller"}}
    existing = await db.scalar(text("select id from auth.users where lower(email) = lower(:e)"), {"e": email})
    async with httpx.AsyncClient(
        base_url=f"{s.supabase_url}/auth/v1/admin", headers={"apikey": key, "Authorization": f"Bearer {key}"}, timeout=15
    ) as client:
        r = await (client.put(f"/users/{existing}", json=body) if existing else client.post("/users", json=body))
    if r.status_code >= 300:
        sys.exit(f"Supabase admin API refused ({r.status_code}): {r.text[:300]}")
    return UUID(r.json()["id"])


async def main() -> None:
    email, password = os.environ.get("DEMO_EMAIL"), os.environ.get("DEMO_PASSWORD")
    if not email or not password or len(password) < 8:
        sys.exit("Set DEMO_EMAIL and DEMO_PASSWORD (8+ characters).")

    async with get_sessionmaker()() as db:
        uid = await upsert_auth_user(db, email, password)
        await db.execute(
            insert(Profile)
            .values(id=uid, email=email, display_name="Demo Traveller", onboarded=True,
                    preferences={"travel_style": "balanced", "pace": "moderate", "currency": "USD"})
            .on_conflict_do_update(index_elements=[Profile.id],
                                   set_={"email": email, "display_name": "Demo Traveller", "onboarded": True})
        )
        for model in (Trip, Conversation, SavedDestination):  # trips cascade to days, items and trip chats
            await db.execute(delete(model).where(model.user_id == uid))
        for slug in DATA["saved_destinations"]:
            db.add(SavedDestination(user_id=uid, slug=slug))

        today = date.today()
        for t in DATA["trips"]:
            meta = t["trip"]
            start = today + timedelta(days=meta["start_offset"])
            match = destinations.match(meta["destination"])
            trip = Trip(
                user_id=uid,
                title=f"{meta['days']} days in {meta['destination']}",
                start_date=start,
                end_date=start + timedelta(days=meta["days"] - 1),
                cover_image=match and match["image"],
                dest_lat=match and match["lat"],
                dest_lng=match and match["lng"],
                share_token=secrets.token_urlsafe(32) if meta["shared"] else None,
                status=TripStatus.draft,
                **{k: meta[k] for k in ("destination", "origin", "round_trip", "travelers", "budget_amount", "currency",
                                        "travel_style", "pace", "accommodation", "transport", "special_requirements")},
            )
            trip.days = []
            if t["roadmap"]:
                trip.roadmap = GeneratedRoadmap.model_validate(t["roadmap"]).model_dump()
            if t["itinerary"]:
                apply_itinerary(trip, GeneratedItinerary.model_validate(t["itinerary"]))
            if t["packing"]:
                trip.packing_list = _packing([PackingGroup.model_validate(g) for g in t["packing"]])
            db.add(trip)
        await db.commit()
    print(f"Demo account ready: {email} ({len(DATA['trips'])} trips).")


if __name__ == "__main__":
    asyncio.run(main())
