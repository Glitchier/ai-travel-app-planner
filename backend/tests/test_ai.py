from app.integrations.ai import get_ai
from app.services.generation import validate_itinerary
from tests.conftest import TRIP, make_plan


async def _draft(client, headers):
    return (await client.post("/api/v1/trips", headers=headers, json=TRIP)).json()["id"]


async def test_invalid_output_gets_one_corrective_retry(client, alice, ai):
    ai.plans = [lambda n: make_plan(n - 1)]  # wrong day count first, then valid default
    tid = await _draft(client, alice)
    await client.post(f"/api/v1/trips/{tid}/generate", headers=alice)
    trip = (await client.get(f"/api/v1/trips/{tid}", headers=alice)).json()
    assert trip["status"] == "ready"
    assert ai.calls[0] == "first" and "expected days numbered 1..3" in ai.calls[1]


async def test_two_invalid_outputs_mark_trip_failed(client, alice, ai):
    ai.plans = [lambda n: make_plan(n, bad_times=True)] * 2
    tid = await _draft(client, alice)
    await client.post(f"/api/v1/trips/{tid}/generate", headers=alice)
    trip = (await client.get(f"/api/v1/trips/{tid}", headers=alice)).json()
    assert trip["status"] == "failed" and trip["error_code"] == "ai_invalid_output" and trip["days"] == []


async def test_implausible_coordinates_are_dropped(client, alice, ai):
    def far(n):
        plan = make_plan(n)
        plan.days[0].items[0].lat, plan.days[0].items[0].lng = 48.85, 2.35  # Paris, not Kyoto
        return plan

    ai.plans = [far]
    tid = await _draft(client, alice)
    await client.post(f"/api/v1/trips/{tid}/generate", headers=alice)
    item = (await client.get(f"/api/v1/trips/{tid}", headers=alice)).json()["days"][0]["items"][0]
    assert item["lat"] is None and item["lng"] is None


async def test_ai_not_configured_returns_503(client, alice, settings, monkeypatch):
    client._transport.app.dependency_overrides.pop(get_ai)  # use the real dependency
    monkeypatch.setattr(settings, "anthropic_api_key", None)
    tid = await _draft(client, alice)
    r = await client.post(f"/api/v1/trips/{tid}/generate", headers=alice)
    assert r.status_code == 503 and r.json()["error"]["code"] == "ai_not_configured"
    assert (await client.get(f"/api/v1/trips/{tid}", headers=alice)).json()["status"] == "draft"


async def test_generation_rate_limit(client, alice):
    tid = await _draft(client, alice)
    for _ in range(5):  # RATE_GENERATE_PER_HOUR=5 in tests
        assert (await client.post(f"/api/v1/trips/{tid}/generate", headers=alice)).status_code == 202
    r = await client.post(f"/api/v1/trips/{tid}/generate", headers=alice)
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 0


def test_validator_flags_time_order_and_format():
    plan = make_plan(2)
    plan.days[1].items[2].start_time = "08:00"  # earlier than previous stop
    plan.days[0].items[0].end_time = "25:99"
    problems = validate_itinerary(plan, 2)
    assert any("not in time order" in p for p in problems)
    assert any("not HH:MM" in p for p in problems)
    assert validate_itinerary(make_plan(2), 2) == []


async def test_roadmap_then_itinerary_follows_it(client, alice, ai):
    tid = (
        await client.post(
            "/api/v1/trips", headers=alice, json={**TRIP, "origin": "Delhi", "round_trip": True}
        )
    ).json()["id"]
    r = await client.post(f"/api/v1/trips/{tid}/roadmap", headers=alice, json={})
    assert r.status_code == 200
    trip = r.json()
    assert trip["round_trip"] is True and trip["status"] == "draft"
    assert trip["roadmap"]["outbound"]["mode"] == "Bus" and trip["roadmap"]["return_leg"]

    seen = {}
    real = ai.generate_itinerary

    async def spy(brief, feedback=None):
        seen["brief"] = brief
        return await real(brief, feedback)

    ai.generate_itinerary = spy
    await client.post(f"/api/v1/trips/{tid}/generate", headers=alice)
    assert "<roadmap>" in seen["brief"] and "Return journey: yes" in seen["brief"]


async def test_one_way_trip_drops_return_leg_and_edits_clear_roadmap(client, alice):
    tid = (await client.post("/api/v1/trips", headers=alice, json={**TRIP, "origin": "Delhi"})).json()["id"]
    trip = (await client.post(f"/api/v1/trips/{tid}/roadmap", headers=alice, json={})).json()
    assert trip["roadmap"]["return_leg"] is None  # not requested, even if the model returns one
    trip = (await client.patch(f"/api/v1/trips/{tid}", headers=alice, json={"round_trip": True})).json()
    assert trip["roadmap"] is None


async def test_roadmap_with_wrong_day_count_retries_once(client, alice, ai):
    real = ai.generate_roadmap
    calls = []

    async def flaky(brief, feedback=None):
        calls.append(feedback)
        r = await real(brief, feedback)
        if feedback is None:
            r.days = r.days[:-1]
        return r

    ai.generate_roadmap = flaky
    tid = await _draft(client, alice)
    assert (await client.post(f"/api/v1/trips/{tid}/roadmap", headers=alice, json={})).status_code == 200
    assert calls[0] is None and "numbered" in calls[1]
