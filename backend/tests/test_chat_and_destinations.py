from tests.conftest import TRIP


async def test_trip_chat_persists_history_with_context(client, alice):
    tid = (await client.post("/api/v1/trips", headers=alice, json=TRIP)).json()["id"]
    r1 = await client.post(f"/api/v1/trips/{tid}/messages", headers=alice, json={"content": "What to pack?"})
    assert r1.status_code == 201 and r1.json()["assistant"]["content"].startswith("echo: What to pack?")
    assert "trip=True" in r1.json()["assistant"]["content"]
    r2 = await client.post(f"/api/v1/trips/{tid}/messages", headers=alice, json={"content": "And shoes?"})
    assert "turns=3" in r2.json()["assistant"]["content"]  # user, assistant, user
    msgs = (await client.get(f"/api/v1/trips/{tid}/messages", headers=alice)).json()
    assert [m["role"] for m in msgs] == ["user", "assistant", "user", "assistant"]
    assert (
        await client.post(f"/api/v1/trips/{tid}/messages", headers=alice, json={"content": ""})
    ).status_code == 422


async def test_assistant_conversations(client, alice, bob):
    base = "/api/v1/assistant"
    r = (await client.post(f"{base}/messages", headers=alice, json={"content": "Warm places in   February?"})).json()
    cid = r["conversation"]["id"]
    assert r["conversation"]["title"] == "Warm places in February?"
    r2 = await client.post(f"{base}/messages", headers=alice, json={"content": "Cheaper?", "conversation_id": cid})
    assert "turns=3" in r2.json()["assistant"]["content"]  # history stays inside the conversation
    await client.post(f"{base}/messages", headers=alice, json={"content": "Other topic"})  # new conversation
    convs = (await client.get(f"{base}/conversations", headers=alice)).json()
    assert [c["title"] for c in convs] == ["Other topic", "Warm places in February?"]
    assert len((await client.get(f"{base}/conversations/{cid}/messages", headers=alice)).json()) == 4
    # Other users can't see, post to or delete it.
    assert (await client.get(f"{base}/conversations", headers=bob)).json() == []
    assert (await client.get(f"{base}/conversations/{cid}/messages", headers=bob)).status_code == 404
    assert (
        await client.post(f"{base}/messages", headers=bob, json={"content": "hi", "conversation_id": cid})
    ).status_code == 404
    assert (await client.delete(f"{base}/conversations/{cid}", headers=bob)).status_code == 404
    assert (await client.delete(f"{base}/conversations/{cid}", headers=alice)).status_code == 204
    assert (await client.get(f"{base}/conversations/{cid}/messages", headers=alice)).status_code == 404
    assert len((await client.get(f"{base}/conversations", headers=alice)).json()) == 1


async def test_destination_catalogue(client):
    all_ = (await client.get("/api/v1/destinations?limit=100")).json()
    assert all_["total"] >= 10
    eu = (await client.get("/api/v1/destinations?region=Europe")).json()
    assert eu["items"] and all(d["region"] == "Europe" for d in eu["items"])
    q = (await client.get("/api/v1/destinations?q=temples")).json()
    assert [d["slug"] for d in q["items"]] == ["kyoto"]
    detail = (await client.get("/api/v1/destinations/kyoto")).json()
    assert detail["highlights"] and detail["typical_daily_cost"]["currency"] == "USD"
    assert (await client.get("/api/v1/destinations/atlantis")).status_code == 404


async def test_saved_destinations(client, alice):
    assert (await client.put("/api/v1/me/saved-destinations/lisbon", headers=alice)).status_code == 204
    assert (
        await client.put("/api/v1/me/saved-destinations/lisbon", headers=alice)
    ).status_code == 204  # idempotent
    assert (await client.put("/api/v1/me/saved-destinations/atlantis", headers=alice)).status_code == 404
    saved = (await client.get("/api/v1/me/saved-destinations", headers=alice)).json()
    assert [d["slug"] for d in saved] == ["lisbon"]
    assert (await client.delete("/api/v1/me/saved-destinations/lisbon", headers=alice)).status_code == 204
    assert (await client.get("/api/v1/me/saved-destinations", headers=alice)).json() == []


async def test_health_and_unknown_route(client):
    assert (await client.get("/api/v1/health")).json() == {"status": "ok", "ai_configured": True}
    r = await client.get("/api/v1/nope")
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"
