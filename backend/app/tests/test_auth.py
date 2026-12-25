"""Authentication and RBAC tests."""


def test_signup_creates_fan_and_ignores_role_escalation(client):
    resp = client.post(
        "/api/auth/signup",
        json={
            "name": "Test User",
            "email": "user@example.com",
            "password": "password123",
            "role": "admin",  # Attempted privilege escalation must be ignored
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert "token" in data and len(data["token"]) > 20
    assert data["user"]["email"] == "user@example.com"
    assert data["user"]["name"] == "Test User"
    assert data["user"]["role"] == "fan"


def test_duplicate_signup_rejected(client):
    payload = {"name": "Alice", "email": "alice@example.com", "password": "password123"}
    assert client.post("/api/auth/signup", json=payload).status_code == 201
    dup = client.post("/api/auth/signup", json=payload)
    assert dup.status_code == 409


def test_login_success_and_password_stored_hashed(client, db_session):
    from app.models.user import User

    client.post(
        "/api/auth/signup",
        json={"name": "Bob", "email": "bob@example.com", "password": "password123"},
    )
    user = db_session.query(User).filter(User.email == "bob@example.com").first()
    assert user is not None
    assert user.hashed_password != "password123"
    assert user.hashed_password.startswith("$2")

    login = client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "password123"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["email"] == "bob@example.com"
    assert "token" in login.json()


def test_login_invalid_password(client):
    client.post(
        "/api/auth/signup",
        json={"name": "Carol", "email": "carol@example.com", "password": "password123"},
    )
    bad = client.post(
        "/api/auth/login",
        json={"email": "carol@example.com", "password": "wrongpassword"},
    )
    assert bad.status_code == 401


def test_invalid_token_rejected(client):
    resp = client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-valid-jwt"})
    assert resp.status_code == 401


def test_fan_cannot_access_admin_endpoints(client, fan_headers):
    sim_resp = client.post("/api/matches/demo/simulate", headers=fan_headers, json={"action": "step"})
    assert sim_resp.status_code == 403

    status_resp = client.get("/api/admin/status", headers=fan_headers)
    assert status_resp.status_code == 403


def test_admin_can_access_admin_endpoints(client, admin_headers):
    status_resp = client.get("/api/admin/status", headers=admin_headers)
    assert status_resp.status_code == 200
    assert status_resp.json()["active_ws_connections"] == 0

    sim_resp = client.post("/api/matches/demo/simulate", headers=admin_headers, json={"action": "step"})
    assert sim_resp.status_code == 200
    assert sim_resp.json()["ball"]["seq"] == 1
