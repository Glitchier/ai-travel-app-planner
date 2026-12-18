"""Unauthenticated endpoints: health, destination catalogue, shared trips."""

from typing import Annotated

from fastapi import APIRouter, Path, Query

from app.api.deps import DB
from app.core.config import get_settings
from app.core.errors import not_found
from app.schemas import SharedTripOut
from app.services import destinations
from app.services import trips as svc

router = APIRouter(tags=["public"])


@router.get("/health")
async def health() -> dict:
    return {"status": "ok", "ai_configured": get_settings().ai_configured}


@router.get("/destinations")
async def list_destinations(
    q: Annotated[str, Query(max_length=100)] = "",
    region: Annotated[str, Query(max_length=40)] = "",
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> dict:
    found = destinations.search(q, region)
    return {"items": found[offset : offset + limit], "total": len(found)}


@router.get("/destinations/{slug}")
async def get_destination(slug: str) -> dict:
    d = destinations.catalogue().get(slug)
    if d is None:
        raise not_found("Destination")
    return d


@router.get("/shared/{token}", response_model=SharedTripOut)
async def shared_trip(token: Annotated[str, Path(max_length=100)], db: DB):
    return await svc.get_shared(db, token)
