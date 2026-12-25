"""Fan chat tests: auth, realtime broadcast, rate limiting (429), and moderation (422)."""


def test_chat_requires_auth(client):
    resp = client.post("/api/matches/demo/chat", json={"text": "Hello!"})
    assert resp.status_code == 401


def test_chat_valid_message_and_realtime_broadcast(client, fan_headers):
    with client.websocket_connect("/ws?matchId=demo&since=0") as ws:
        assert ws.receive_json()["type"] == "connected"
        assert ws.receive_json()["type"] == "replay_complete"

        resp = client.post(
            "/api/matches/demo/chat",
            headers=fan_headers,
            json={"text": "Great shot!"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["text"] == "Great shot!"
        assert data["moderation_status"] == "approved"

        evt = ws.receive_json()
        assert evt["type"] == "chat"
        assert evt["message"]["text"] == "Great shot!"


def test_chat_moderation_rejects_abusive_message_and_does_not_broadcast(client, fan_headers):
    with client.websocket_connect("/ws?matchId=demo&since=0") as ws:
        assert ws.receive_json()["type"] == "connected"
        assert ws.receive_json()["type"] == "replay_complete"

        resp = client.post(
            "/api/matches/demo/chat",
            headers=fan_headers,
            json={"text": "I will kill you after the match"},
        )
        assert resp.status_code == 422

        # Verify abusive message is NOT in public approved chat history
        history = client.get("/api/matches/demo/chat").json()["messages"]
        assert len(history) == 0


def test_chat_rate_limit_five_per_ten_seconds(client, fan_headers):
    for i in range(5):
        r = client.post(
            "/api/matches/demo/chat",
            headers=fan_headers,
            json={"text": f"Cheering message {i + 1}"},
        )
        assert r.status_code == 201

    sixth = client.post(
        "/api/matches/demo/chat",
        headers=fan_headers,
        json={"text": "Too fast message 6"},
    )
    assert sixth.status_code == 429
    assert "Retry-After" in sixth.headers
