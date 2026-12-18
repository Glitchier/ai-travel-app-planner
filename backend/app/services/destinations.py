"""Curated, read-only destination catalogue shipped with the app."""

import json
from functools import lru_cache
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data" / "destinations.json"
SUMMARY_FIELDS = (
    "slug",
    "name",
    "country",
    "region",
    "tagline",
    "image",
    "image_credit",
    "best_months",
    "tags",
    "lat",
    "lng",
)


@lru_cache
def catalogue() -> dict[str, dict]:
    return {d["slug"]: d for d in json.loads(DATA.read_text(encoding="utf-8"))}


def summary(d: dict) -> dict:
    return {k: d[k] for k in SUMMARY_FIELDS}


def search(q: str = "", region: str = "") -> list[dict]:
    q = q.strip().lower()
    out = []
    for d in catalogue().values():
        if region and d["region"].lower() != region.lower():
            continue
        hay = " ".join([d["name"], d["country"], d["region"], d["tagline"], *d["tags"]]).lower()
        if q and q not in hay:
            continue
        out.append(summary(d))
    return out


def match(destination: str) -> dict | None:
    """Best-effort match of free-text destination to a catalogue entry (for cover images)."""
    text = destination.lower()
    for d in catalogue().values():
        names = {d["name"].lower(), d["slug"].replace("-", " "), d["name"].split(" & ")[0].lower()}
        if any(n in text for n in names):
            return d
    return None
