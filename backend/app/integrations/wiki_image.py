"""Cover photo for destinations outside the curated catalogue: the lead image of the best-matching
Wikipedia article about a *place*, freely licensed images only (free, no key)."""

from math import cos, hypot, radians

import httpx

from app.core.config import get_settings

URL = "https://en.wikipedia.org/w/api.php"
NEAR_KM = 150


def _km(a: tuple[float, float], b: tuple[float, float]) -> float:
    # Equirectangular approximation: plenty for "is it within ~150 km".
    x = radians(b[1] - a[1]) * cos(radians((a[0] + b[0]) / 2))
    return hypot(x, radians(b[0] - a[0])) * 6371


def pick(pages: list[dict], near: tuple[float, float] | None) -> str | None:
    """First search hit that is a place (has coordinates), has a free image and, when the trip's
    location is known, lies near it. Typos like "Spitti" otherwise match unrelated articles."""
    for p in sorted(pages, key=lambda p: p.get("index", 0)):
        src = p.get("thumbnail", {}).get("source")
        coords = (p.get("coordinates") or [None])[0]
        if not src or not coords:
            continue
        if near and _km(near, (coords["lat"], coords["lon"])) > NEAR_KM:
            continue
        return src
    return None


async def _pages(params: dict) -> list[dict]:
    base = {
        "action": "query",
        "format": "json",
        "formatversion": "2",
        "piprop": "thumbnail",
        "pithumbsize": "1280",
        "pilicense": "free",
    }
    # Wikimedia's robot policy rejects requests whose User-Agent has no contact URL; use the site's own.
    site = (get_settings().cors_origins or ["https://localhost"])[0]
    try:
        async with httpx.AsyncClient(
            timeout=5, headers={"User-Agent": f"Travelingo/0.1 (+{site})"}
        ) as client:
            r = await client.get(URL, params=base | params)
            r.raise_for_status()
            return r.json().get("query", {}).get("pages", [])
    except (httpx.HTTPError, ValueError):
        return []  # a missing cover is cosmetic; never fail trip creation over it


async def lead_image(query: str, near: tuple[float, float] | None = None) -> str | None:
    pages = await _pages(
        {"generator": "search", "gsrsearch": query, "gsrlimit": "8", "prop": "pageimages|coordinates"}
    )
    if (src := pick(pages, near)) or not near:
        return src
    # Name didn't match (e.g. a typo): fall back to the nearest article with a photo.
    nearby = await _pages(
        {
            "generator": "geosearch",
            "ggscoord": f"{near[0]}|{near[1]}",
            "ggsradius": "10000",
            "ggslimit": "10",
            "prop": "pageimages|coordinates",
        }
    )
    return pick(nearby, None)
