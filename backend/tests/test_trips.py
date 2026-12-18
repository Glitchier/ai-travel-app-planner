from tests.conftest import TRIP


async def _ready_trip(client, headers, **overrides):
    r = await client.post("/api/v1/trips", headers=headers, json={**TRIP, **overrides})
    assert r.status_code == 201, r.text
    tid = r.json()["id"]
    g = await client.post(f"/api/v1/trips/{tid}/generate", headers=headers)
    assert g.status_code == 202, g.text
    trip = (await client.get(f"/api/v1/trips/{tid}", headers=headers)).json()
    assert trip["status"] == "ready", trip
    return trip


async def test_create_validates_dates(client, alice):
    bad = await client.post("/api/v1/trips", headers=alice, json={**TRIP, "end_date": "2030-03-01"})
    assert bad.status_code == 422
    long = await client.post("/api/v1/trips", headers=alice, json={**TRIP, "end_date": "2030-04-22"})
    assert long.status_code == 422
    ok = await client.post("/api/v1/trips", headers=alice, json={**TRIP, "end_date": "2030-04-21"})
    assert ok.status_code == 201


async def test_create_matches_catalogue_and_starts_as_draft(client, alice):
    r = await client.post("/api/v1/trips", headers=alice, json=TRIP)
    body = r.json()
    assert body["status"] == "draft" and body["days"] == []
    assert body["title"] == "3 days in Kyoto, Japan"
    assert body["cover_image"] and body["dest_lat"] == 35.0116


async def test_generate_builds_days_items_and_budget(client, alice):
    trip = await _ready_trip(client, alice)
    assert [d["day_number"] for d in trip["days"]] == [1, 2, 3]
    assert trip["days"][1]["date"] == "2030-04-02"
    assert trip["days"][0]["items"][0]["start_time"] == "09:00"
    b = trip["budget_breakdown"]
    # 2 nights x 100 + per day (10 food... ) items 10+20+30 per day x3 = 180 + other 50
    assert b["accommodation"] == 200 and b["other"] == 50 and b["total"] == 200 + 180 + 50
    assert trip["tips"] and trip["packing_list"][0]["items"][0]["bag"] == "wear"  # from the packing call


async def test_list_filters_and_pagination(client, alice):
    for d in ("2030-01-01", "2020-01-01"):
        await client.post("/api/v1/trips", headers=alice, json={**TRIP, "start_date": d, "end_date": d})
    up = (await client.get("/api/v1/trips?when=upcoming", headers=alice)).json()
    past = (await client.get("/api/v1/trips?when=past", headers=alice)).json()
    assert up["total"] == 1 and past["total"] == 1
    page = (await client.get("/api/v1/trips?limit=1&sort=start_date", headers=alice)).json()
    assert page["total"] == 2 and len(page["items"]) == 1 and page["items"][0]["start_date"] == "2020-01-01"
    assert (await client.get("/api/v1/trips?sort=drop_table", headers=alice)).status_code == 422


async def test_users_cannot_touch_each_others_trips(client, alice, bob):
    trip = await _ready_trip(client, alice)
    tid, item = trip["id"], trip["days"][0]["items"][0]["id"]
    assert (await client.get(f"/api/v1/trips/{tid}", headers=bob)).status_code == 404
    assert (
        await client.patch(f"/api/v1/trips/{tid}", headers=bob, json={"title": "pwned"})
    ).status_code == 404
    assert (await client.delete(f"/api/v1/trips/{tid}", headers=bob)).status_code == 404
    assert (
        await client.patch(f"/api/v1/trips/{tid}/items/{item}", headers=bob, json={"title": "x"})
    ).status_code == 404
    assert (await client.delete(f"/api/v1/trips/{tid}/items/{item}", headers=bob)).status_code == 404
    assert (await client.post(f"/api/v1/trips/{tid}/generate", headers=bob)).status_code == 404
    assert (await client.get(f"/api/v1/trips/{tid}/messages", headers=bob)).status_code == 404
    assert (await client.post(f"/api/v1/trips/{tid}/share", headers=bob)).status_code == 404
    assert (await client.get("/api/v1/trips", headers=bob)).json()["total"] == 0
    assert (await client.get(f"/api/v1/trips/{tid}", headers=alice)).json()["title"] != "pwned"


async def test_item_crud_reorder_and_budget_recompute(client, alice):
    trip = await _ready_trip(client, alice)
    tid, day = trip["id"], trip["days"][0]
    ids = [i["id"] for i in day["items"]]
    total = trip["budget_breakdown"]["total"]

    r = await client.post(
        f"/api/v1/trips/{tid}/days/1/items",
        headers=alice,
        json={"kind": "restaurant", "title": "Ramen", "est_cost": 25},
    )
    assert r.status_code == 201 and r.json()["position"] == 3
    after_add = (await client.get(f"/api/v1/trips/{tid}", headers=alice)).json()
    assert after_add["budget_breakdown"]["total"] == total + 25

    p = await client.patch(
        f"/api/v1/trips/{tid}/items/{ids[0]}", headers=alice, json={"title": "Renamed", "notes": "Book ahead"}
    )
    assert p.json()["title"] == "Renamed" and p.json()["notes"] == "Book ahead"
    bad_time = await client.patch(
        f"/api/v1/trips/{tid}/items/{ids[0]}",
        headers=alice,
        json={"start_time": "18:00", "end_time": "10:00"},
    )
    assert bad_time.status_code == 422
    null_title = await client.patch(
        f"/api/v1/trips/{tid}/items/{ids[0]}", headers=alice, json={"title": None}
    )
    assert null_title.status_code == 422

    new_order = [ids[2], ids[0], ids[1], r.json()["id"]]
    o = await client.put(f"/api/v1/trips/{tid}/days/1/order", headers=alice, json={"item_ids": new_order})
    assert [i["id"] for i in o.json()["items"]] == new_order
    partial = await client.put(
        f"/api/v1/trips/{tid}/days/1/order", headers=alice, json={"item_ids": new_order[:2]}
    )
    assert partial.status_code == 422

    assert (await client.delete(f"/api/v1/trips/{tid}/items/{ids[1]}", headers=alice)).status_code == 204
    final = (await client.get(f"/api/v1/trips/{tid}", headers=alice)).json()["days"][0]["items"]
    assert [i["position"] for i in final] == [0, 1, 2] and ids[1] not in [i["id"] for i in final]


async def test_regenerate_day_replaces_only_that_day(client, alice):
    trip = await _ready_trip(client, alice)
    tid = trip["id"]
    r = await client.post(
        f"/api/v1/trips/{tid}/days/2/regenerate", headers=alice, json={"instructions": "more food"}
    )
    assert r.status_code == 200 and r.json()["title"] == "Regenerated" and len(r.json()["items"]) == 2
    after = (await client.get(f"/api/v1/trips/{tid}", headers=alice)).json()
    assert after["days"][0]["title"] == "Day 1 theme" and after["days"][1]["title"] == "Regenerated"
    assert (
        await client.post(f"/api/v1/trips/{tid}/days/9/regenerate", headers=alice, json={})
    ).status_code == 404


async def test_changing_dates_resets_plan_to_draft(client, alice):
    trip = await _ready_trip(client, alice)
    r = await client.patch(f"/api/v1/trips/{trip['id']}", headers=alice, json={"end_date": "2030-04-05"})
    assert r.json()["status"] == "draft" and r.json()["days"] == []
    bad = await client.patch(f"/api/v1/trips/{trip['id']}", headers=alice, json={"end_date": "2029-01-01"})
    assert bad.status_code == 422
    same = await client.patch(f"/api/v1/trips/{trip['id']}", headers=alice, json={"title": "Renamed"})
    assert same.json()["title"] == "Renamed"


async def test_share_link_lifecycle(client, alice):
    trip = await _ready_trip(client, alice)
    tid = trip["id"]
    tok = (await client.post(f"/api/v1/trips/{tid}/share", headers=alice)).json()["share_token"]
    assert len(tok) >= 40
    assert (await client.post(f"/api/v1/trips/{tid}/share", headers=alice)).json()[
        "share_token"
    ] == tok  # idempotent
    public = await client.get(f"/api/v1/shared/{tok}")
    assert (
        public.status_code == 200 and public.json()["share_token"] is None and len(public.json()["days"]) == 3
    )
    assert (await client.delete(f"/api/v1/trips/{tid}/share", headers=alice)).status_code == 204
    assert (await client.get(f"/api/v1/shared/{tok}")).status_code == 404


async def test_draft_trips_cannot_be_shared(client, alice):
    tid = (await client.post("/api/v1/trips", headers=alice, json=TRIP)).json()["id"]
    assert (await client.post(f"/api/v1/trips/{tid}/share", headers=alice)).status_code == 409


async def test_delete_trip(client, alice):
    trip = await _ready_trip(client, alice)
    assert (await client.delete(f"/api/v1/trips/{trip['id']}", headers=alice)).status_code == 204
    assert (await client.get(f"/api/v1/trips/{trip['id']}", headers=alice)).status_code == 404


def test_cover_pick_skips_non_places_and_far_places():
    from app.integrations.wiki_image import pick

    car = {"index": 1, "thumbnail": {"source": "car.jpg"}}  # no coordinates: not a place
    far = {"index": 2, "thumbnail": {"source": "far.jpg"}, "coordinates": [{"lat": 48.85, "lon": 2.35}]}
    spiti = {"index": 3, "thumbnail": {"source": "spiti.jpg"}, "coordinates": [{"lat": 32.2, "lon": 78.0}]}
    assert pick([spiti, far, car], near=(32.25, 78.03)) == "spiti.jpg"
    assert pick([car, far], near=None) == "far.jpg"
    assert pick([car], near=None) is None


async def test_refresh_packing_rebuilds_only_the_list(client, alice, bob, ai):
    tid = (await client.post("/api/v1/trips", headers=alice, json=TRIP)).json()["id"]
    r = await client.post(f"/api/v1/trips/{tid}/packing", headers=alice)
    assert r.status_code == 200
    jacket = {
        "name": "Jacket", "quantity": 1, "unit": "piece", "per_person": True, "essential": True, "bag": "wear",
        "note": "Cold nights",
    }
    assert r.json()["packing_list"] == [{"category": "Clothing", "items": [jacket]}]
    # Grounded in the forecast (only when the trip has coordinates) and the planned days.
    assert "Planned days" in ai.packing_briefs[-1]
    assert (await client.post(f"/api/v1/trips/{tid}/packing", headers=bob)).status_code == 404


def test_demo_seed_data_passes_itinerary_validation():
    import json
    from pathlib import Path

    from app.integrations.ai.schemas import GeneratedItinerary, GeneratedRoadmap, PackingGroup
    from app.services import destinations
    from app.services.generation import validate_itinerary

    data = json.loads((Path(__file__).parents[1] / "scripts" / "demo_data.json").read_text(encoding="utf-8"))
    for t in data["trips"]:
        assert destinations.match(t["trip"]["destination"])  # cover image + coordinates come from the catalogue
        if t["itinerary"]:
            plan = GeneratedItinerary.model_validate(t["itinerary"])
            assert validate_itinerary(plan, t["trip"]["days"]) == []
        if t["roadmap"]:
            GeneratedRoadmap.model_validate(t["roadmap"])
        for g in t["packing"] or []:
            PackingGroup.model_validate(g)
    assert all(s in destinations.catalogue() for s in data["saved_destinations"])
