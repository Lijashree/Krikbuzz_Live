"""Pytest fixtures for isolated database and FastAPI TestClient."""

import os
import tempfile

import pytest
from fastapi.testclient import TestClient

from app.core.config import reset_settings_cache
from app.core.security import create_access_token, hash_password
from app.database.base import Base
from app.database.init_db import init_db
from app.database.session import configure_database, get_engine, get_session_factory
from app.main import create_app
from app.models.user import User
from app.services.rate_limiter import rate_limiter


@pytest.fixture()
def test_db_url():
    fd, path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    url = f"sqlite:///{path}"
    yield url
    if os.path.exists(path):
        try:
            os.remove(path)
        except OSError:
            pass
    for suffix in ("-wal", "-shm"):
        sidecar = path + suffix
        if os.path.exists(sidecar):
            try:
                os.remove(sidecar)
            except OSError:
                pass


@pytest.fixture()
def client(test_db_url, monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "testing")
    monkeypatch.setenv("DATABASE_URL", test_db_url)
    monkeypatch.setenv("REDIS_URL", "")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("JWT_SECRET_KEY", "test-secret-key-for-krikbuzz-live-unit-tests-12345")
    monkeypatch.setenv("SIMULATOR_ENABLED_IN_API", "false")
    monkeypatch.setenv("ADMIN_EMAIL", "admin@krikbuzz-test.com")
    monkeypatch.setenv("ADMIN_PASSWORD", "AdminTestPass123!")

    reset_settings_cache()
    rate_limiter.reset_local()
    configure_database(test_db_url)

    engine = get_engine()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    session_factory = get_session_factory()
    db = session_factory()
    try:
        init_db(db)
    finally:
        db.close()

    app = create_app()
    with TestClient(app) as tc:
        yield tc

    engine.dispose()


@pytest.fixture()
def db_session(client):
    session_factory = get_session_factory()
    db = session_factory()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def fan_headers(client):
    resp = client.post(
        "/api/auth/signup",
        json={"name": "Test Fan", "email": "fan@example.com", "password": "password123"},
    )
    assert resp.status_code == 201
    token = resp.json()["token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def second_fan_headers(client):
    resp = client.post(
        "/api/auth/signup",
        json={"name": "Second Fan", "email": "fan2@example.com", "password": "password123"},
    )
    assert resp.status_code == 201
    token = resp.json()["token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers(client):
    resp = client.post(
        "/api/auth/login",
        json={"email": "admin@krikbuzz-test.com", "password": "AdminTestPass123!"},
    )
    assert resp.status_code == 200
    assert resp.json()["user"]["role"] == "admin"
    token = resp.json()["token"]
    return {"Authorization": f"Bearer {token}"}
