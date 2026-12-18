"""Structured output the AI must return. Kept to plain JSON-schema types; semantic checks live in
services/generation.py (day count, time order, coordinate sanity) because schemas can't express them."""

from typing import Literal

from pydantic import BaseModel, Field

Kind = Literal["attraction", "restaurant", "activity", "transport", "lodging", "note"]


class GeneratedItem(BaseModel):
    kind: Kind
    title: str
    description: str | None = Field(description="One or two sentences: why go, what to do there.")
    start_time: str | None = Field(description="24h HH:MM local time")
    end_time: str | None = Field(description="24h HH:MM local time")
    location_name: str | None = Field(description="Neighbourhood or address a traveller can search for")
    lat: float | None
    lng: float | None
    est_cost: float | None = Field(
        description="Estimated cost for the whole group in the trip currency; 0 if free; null if unknown. "
        "Lodging items must be 0 (accommodation is budgeted separately)."
    )


class GeneratedDay(BaseModel):
    day_number: int
    title: str = Field(description="Short theme for the day, e.g. 'Old town and river walk'")
    summary: str
    items: list[GeneratedItem]


class PackingItem(BaseModel):
    name: str = Field(description="Specific item, e.g. 'Insulated down jacket (-20°C rated)', not 'Jacket'")
    quantity: int = Field(ge=1, le=50)
    unit: str = Field(description="Singular counting unit: piece, pair, set, bottle, tube, pack, roll")
    per_person: bool = Field(description="True if quantity is for each traveller (clothing, toiletries); false if shared")
    essential: bool = Field(description="True if the trip is hard or unsafe without it; false for nice-to-haves")
    bag: Literal["carry_on", "checked", "wear"] = Field(
        description="carry_on: documents, meds, valuables, electronics, liquids allowed in cabin; "
        "wear: bulky items worn on travel day; checked: everything else"
    )
    note: str = Field(description="Under 70 characters: why this trip needs it (weather, activity, day). Empty if obvious.")


class PackingGroup(BaseModel):
    category: str
    items: list[PackingItem]


class GeneratedItinerary(BaseModel):
    title: str = Field(description="Trip title, e.g. '5 days of food and temples in Kyoto'")
    summary: str = Field(description="Two or three sentences describing the trip")
    dest_lat: float
    dest_lng: float
    days: list[GeneratedDay]
    accommodation_per_night: float = Field(
        description="Estimated total per night for the whole group, trip currency"
    )
    other_costs: float = Field(description="Local SIM, tips, entry fees not tied to a stop, etc. Whole trip.")
    budget_notes: str
    tips: list[str] = Field(description="4-6 practical local tips")


class RoadmapLeg(BaseModel):
    from_place: str
    to_place: str
    mode: str = Field(description="e.g. 'Flight + taxi', 'Overnight bus', 'Self-drive'")
    duration: str = Field(description="Door-to-door estimate, e.g. '6-7 h'")
    est_cost: float | None = Field(description="Whole group, trip currency; null if unknown")
    notes: str | None = Field(description="One line: booking tip, best departure time, etc.")


class RoadmapDay(BaseModel):
    day_number: int
    title: str = Field(description="Short theme, e.g. 'Kaza and Key Monastery'")
    base: str = Field(description="Where the traveller sleeps that night")
    highlights: list[str] = Field(description="2-4 main stops or experiences")


class GeneratedRoadmap(BaseModel):
    summary: str = Field(description="Two sentences on the shape of the trip and why")
    outbound: RoadmapLeg | None = Field(description="Getting there from the origin; null if no origin")
    days: list[RoadmapDay]
    return_leg: RoadmapLeg | None = Field(description="Getting back to the origin; null unless requested")


class GeneratedPacking(BaseModel):
    packing_list: list[PackingGroup]
