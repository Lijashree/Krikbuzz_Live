"""WebSocket realtime broadcast, ordering, replay, and multi-client tests."""

import asyncio

from fastapi.testclient import TestClient

from app.core.config import Settings, reset_settings_cache
from app.database.base import Base
from app.database.init_db import init_db
from app.database.session import configure_database, get_engine, get_session_factory
from app.main import create_app
from app.simulator.engine import simulate_next_ball
from app.simulator.worker import SimulatorLeaderLock
from app.websocket.db_relay import LocalDatabaseRelay
from app.websocket.manager import ws_manager


def test_websocket_replay_and_no_duplicates(client, db_session):
    for _ in range(5):
        simulate_next_ball(db_session, "demo")

    with client.websocket_connect("/ws?matchId=demo&since=2") as ws:
        conn_msg = ws.receive_json()
        assert conn_msg["type"] == "connected"

        received = []
        while True:
            msg = ws.receive_json()
            if msg["type"] == "replay_complete":
                break
            if msg["type"] == "ball":
                received.append(msg["seq"])

        assert received == [3, 4, 5]


def test_websocket_live_broadcast_to_multiple_clients(client, admin_headers):
    with client.websocket_connect("/ws?matchId=demo&since=0") as ws1, client.websocket_connect(
        "/ws?matchId=demo&since=0"
    ) as ws2:
        # Drain initial handshake messages
        for ws in (ws1, ws2):
            assert ws.receive_json()["type"] == "connected"
            assert ws.receive_json()["type"] == "replay_complete"

        # Emit 3 live balls via admin endpoint
        for expected_seq in (1, 2, 3):
            r = client.post(
                "/api/matches/demo/simulate",
                headers=admin_headers,
                json={"action": "step"},
            )
            assert r.status_code == 200
            assert r.json()["ball"]["seq"] == expected_seq

        for ws in (ws1, ws2):
            seqs = []
            while len(seqs) < 3:
                evt = ws.receive_json()
                if evt["type"] == "ball":
                    seqs.append(evt["seq"])
            assert seqs == [1, 2, 3]


def test_websocket_reconnect_recovers_all_missed_balls(client, admin_headers):
    # Emit balls 1 & 2 before client disconnects
    for _ in range(2):
        assert (
            client.post("/api/matches/demo/simulate", headers=admin_headers, json={"action": "step"}).status_code
            == 200
        )

    # Simulate client disconnect while balls 3, 4, 5 happen
    for _ in range(3):
        assert (
            client.post("/api/matches/demo/simulate", headers=admin_headers, json={"action": "step"}).status_code
            == 200
        )

    # Client reconnects with since=2 -> receives 3, 4, 5, then live ball 6
    with client.websocket_connect("/ws?matchId=demo&since=2") as ws:
        assert ws.receive_json()["type"] == "connected"
        seqs = []
        while True:
            evt = ws.receive_json()
            if evt["type"] == "replay_complete":
                break
            if evt["type"] == "ball":
                seqs.append(evt["seq"])
        assert seqs == [3, 4, 5]

        # Now live ball 6 arrives seamlessly
        r = client.post("/api/matches/demo/simulate", headers=admin_headers, json={"action": "step"})
        assert r.status_code == 200
        while True:
            evt = ws.receive_json()
            if evt["type"] == "ball":
                assert evt["seq"] == 6
                break


def test_embedded_simulator_config_defaults():
    # Local dev without Redis -> embedded simulator ON automatically
    dev_no_redis = Settings(
        _env_file=None,
        environment="development",
        redis_url=None,
        simulator_enabled_in_api=None,
    )
    assert dev_no_redis.should_run_embedded_simulator is True

    # Local dev WITH Redis -> standalone worker mode
    dev_with_redis = Settings(
        _env_file=None,
        environment="development",
        redis_url="redis://localhost:6379/0",
        simulator_enabled_in_api=None,
    )
    assert dev_with_redis.should_run_embedded_simulator is False

    # Production without explicit override -> standalone worker mode
    prod = Settings(
        _env_file=None,
        environment="production",
        redis_url=None,
        simulator_enabled_in_api=None,
    )
    assert prod.should_run_embedded_simulator is False

    # Explicit override always wins
    dev_explicit_off = Settings(
        _env_file=None,
        environment="development",
        redis_url=None,
        simulator_enabled_in_api=False,
    )
    assert dev_explicit_off.should_run_embedded_simulator is False

    prod_explicit_on = Settings(
        _env_file=None,
        environment="production",
        redis_url=None,
        simulator_enabled_in_api=True,
    )
    assert prod_explicit_on.should_run_embedded_simulator is True


def test_leader_lock_prevents_duplicate_simulator(client):
    lock1 = SimulatorLeaderLock("demo", "worker-a")
    lock2 = SimulatorLeaderLock("demo", "worker-b")
    try:
        assert lock1.try_acquire() is True
        assert lock2.try_acquire() is False
    finally:
        lock1.release()
        assert lock2.try_acquire() is True
        lock2.release()


def test_db_relay_delivers_external_worker_balls_without_refresh(client, db_session):
    """Simulate a separate worker writing to DB without Redis; relay pushes live to WS."""
    relay = LocalDatabaseRelay()

    # Existing ball 1 before client connects (replayed on connect)
    simulate_next_ball(db_session, "demo")

    with client.websocket_connect("/ws?matchId=demo&since=0") as ws:
        assert ws.receive_json()["type"] == "connected"
        replayed = ws.receive_json()
        assert replayed["type"] == "ball" and replayed["seq"] == 1
        assert ws.receive_json()["type"] == "replay_complete"

        # First poll anchors relay at seq=1 (does not duplicate ball 1)
        sent_initial = asyncio.run(relay.poll_once(ws_manager))
        assert sent_initial == 0

        # External worker writes ball 2 and ball 3 directly to DB without calling EventBus
        simulate_next_ball(db_session, "demo")
        simulate_next_ball(db_session, "demo")

        sent = asyncio.run(relay.poll_once(ws_manager))
        assert sent == 2

        received = []
        while len(received) < 2:
            evt = ws.receive_json()
            if evt["type"] == "ball":
                received.append(evt["seq"])
        assert received == [2, 3]


def test_embedded_simulator_auto_delivers_ball_over_websocket(test_db_url, monkeypatch):
    """With SIMULATOR_ENABLED_IN_API=true and no Redis, a new ball arrives automatically."""
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.setenv("DATABASE_URL", test_db_url)
    monkeypatch.setenv("REDIS_URL", "")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("SIMULATOR_ENABLED_IN_API", "true")
    monkeypatch.setenv("SIMULATOR_INTERVAL_SECONDS", "1.0")
    monkeypatch.setenv("JWT_SECRET_KEY", "test-secret-key-for-krikbuzz-live-unit-tests-12345")

    reset_settings_cache()
    configure_database(test_db_url)
    engine = get_engine()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = get_session_factory()()
    try:
        init_db(db)
    finally:
        db.close()

    app = create_app()
    with TestClient(app) as tc:
        with tc.websocket_connect("/ws?matchId=demo&since=0") as ws:
            seen_seqs = []
            # Wait for at least 2 automatically emitted balls (no manual step or refresh)
            for _ in range(10):
                evt = ws.receive_json()
                if evt["type"] == "ball":
                    seen_seqs.append(evt["seq"])
                    if len(seen_seqs) >= 2:
                        break
            assert len(seen_seqs) >= 2
            assert seen_seqs == sorted(set(seen_seqs))
            assert seen_seqs[1] == seen_seqs[0] + 1
    engine.dispose()
