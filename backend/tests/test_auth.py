import uuid

from tests.conftest import token


async def test_missing_token_is_401(client):
    r = await client.get("/api/v1/me")
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "unauthorized"


async def test_bad_signature_expired_and_wrong_audience_are_401(client):
    uid = str(uuid.uuid4())
    for bad in (
        token(uid, secret="wrong-secret-" + "y" * 32),
        token(uid, exp_in=-10),
        token(uid, aud="anon"),
        "not-a-jwt",
    ):
        r = await client.get("/api/v1/me", headers={"Authorization": f"Bearer {bad}"})
        assert r.status_code == 401, bad


async def test_me_creates_profile_from_token(client, alice):
    r = await client.get("/api/v1/me", headers=alice)
    assert r.status_code == 200
    body = r.json()
    assert (
        body["display_name"] == "Test User"
        and body["onboarded"] is False
        and body["preferences"]["dietary"] == []
    )


async def test_update_preferences_and_onboarding(client, alice):
    prefs = {"travel_style": "budget", "pace": "relaxed", "currency": "INR"}
    r = await client.patch("/api/v1/me", headers=alice, json={"preferences": prefs, "onboarded": True})
    assert r.status_code == 200
    assert r.json()["preferences"]["travel_style"] == "budget" and r.json()["onboarded"] is True
    bad = await client.patch("/api/v1/me", headers=alice, json={"preferences": {"travel_style": "yolo"}})
    assert bad.status_code == 422 and bad.json()["error"]["code"] == "validation_error"
    extra = await client.patch("/api/v1/me", headers=alice, json={"id": str(uuid.uuid4())})
    assert extra.status_code == 422  # can't mass-assign fields


async def test_cors_allows_only_configured_origin(client):
    ok = await client.options(
        "/api/v1/health", headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET"}
    )
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:3000"
    evil = await client.options(
        "/api/v1/health", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"}
    )
    assert "access-control-allow-origin" not in evil.headers


def test_stale_preference_keys_are_ignored_on_read():
    from app.schemas import StoredPreferences

    assert StoredPreferences.model_validate({"pace": "relaxed", "interests": ["food"]}).pace == "relaxed"


async def test_demo_account_is_flagged_and_cannot_be_deleted(client, alice, settings, monkeypatch):
    me = (await client.get("/api/v1/me", headers=alice)).json()
    assert me["is_demo"] is False
    monkeypatch.setattr(settings, "demo_email", me["email"].upper())  # match is case-insensitive
    assert (await client.get("/api/v1/me", headers=alice)).json()["is_demo"] is True
    r = await client.delete("/api/v1/me", headers=alice)
    assert r.status_code == 403
    assert (await client.get("/api/v1/me", headers=alice)).status_code == 200
