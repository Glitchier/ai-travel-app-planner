"""Deterministic budget from the itinerary: recomputed after every edit so totals never drift."""

from decimal import Decimal

from app.models import ItemKind, Trip

CATEGORY = {
    ItemKind.restaurant: "food",
    ItemKind.attraction: "activities",
    ItemKind.activity: "activities",
    ItemKind.transport: "transport",
    ItemKind.lodging: "accommodation",
    ItemKind.note: "other",
}


def compute_budget(trip: Trip) -> dict | None:
    """Budget = per-night accommodation x nights + item costs by category + other costs.
    `accommodation_per_night`, `other_base` and `notes` are AI inputs kept in the same JSON."""
    base = trip.budget_breakdown or {}
    if "accommodation_per_night" not in base:
        return trip.budget_breakdown
    nights = max((trip.end_date - trip.start_date).days, 0)
    totals = {
        "accommodation": Decimal(str(base["accommodation_per_night"])) * nights,
        "transport": Decimal(0),
        "food": Decimal(0),
        "activities": Decimal(0),
        "other": Decimal(str(base.get("other_base", 0))),
    }
    for day in trip.days:
        for item in day.items:
            if item.est_cost:
                totals[CATEGORY[item.kind]] += Decimal(item.est_cost)
    out = {k: float(round(v, 2)) for k, v in totals.items()}
    return {
        **out,
        "total": float(round(sum(totals.values()), 2)),
        "currency": trip.currency,
        "notes": base.get("notes"),
        "accommodation_per_night": base["accommodation_per_night"],
        "other_base": base.get("other_base", 0),
    }


if __name__ == "__main__":
    # Self-check: 2 nights x 100 + food 30 + activity 20 + other 10 = 260
    from datetime import date
    from types import SimpleNamespace as NS

    t = NS(
        start_date=date(2027, 1, 1),
        end_date=date(2027, 1, 3),
        currency="USD",
        budget_breakdown={"accommodation_per_night": 100, "other_base": 10},
        days=[
            NS(
                items=[
                    NS(kind=ItemKind.restaurant, est_cost=Decimal(30)),
                    NS(kind=ItemKind.activity, est_cost=Decimal(20)),
                    NS(kind=ItemKind.note, est_cost=None),
                ]
            )
        ],
    )
    b = compute_budget(t)  # type: ignore[arg-type]
    assert b and b["total"] == 260 and b["accommodation"] == 200 and b["food"] == 30, b
    print("ok", b)
