REGISTER_PAYLOAD = {
    "email": "test@example.com",
    "password": "strongpass123",
    "name": "Тэст",
}


def test_register_returns_tokens(client):
    res = client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
    assert res.status_code == 201
    body = res.json()
    assert body["access_token"]
    assert body["refresh_token"]


def test_register_duplicate_email_conflict(client):
    client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
    res = client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
    assert res.status_code == 409


def test_register_short_password_rejected(client):
    res = client.post(
        "/api/v1/auth/register",
        json={"email": "a@b.com", "password": "short"},
    )
    assert res.status_code == 422


def test_login_success_and_me(client):
    client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "test@example.com", "password": "strongpass123"},
    )
    assert res.status_code == 200
    access = res.json()["access_token"]

    me = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {access}"})
    assert me.status_code == 200
    assert me.json()["email"] == "test@example.com"
    assert "hashed_password" not in me.json()


def test_login_wrong_password(client):
    client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "test@example.com", "password": "wrongpass123"},
    )
    assert res.status_code == 401


def test_me_requires_auth(client):
    assert client.get("/api/v1/users/me").status_code == 401
    res = client.get("/api/v1/users/me", headers={"Authorization": "Bearer bogus"})
    assert res.status_code == 401


def test_refresh_rotates_token(client):
    reg = client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
    old_refresh = reg.json()["refresh_token"]

    res = client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh})
    assert res.status_code == 200
    new_refresh = res.json()["refresh_token"]
    assert new_refresh != old_refresh

    # Old refresh token must be revoked after rotation.
    res2 = client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh})
    assert res2.status_code == 401

    # New one still works.
    res3 = client.post("/api/v1/auth/refresh", json={"refresh_token": new_refresh})
    assert res3.status_code == 200


def test_logout_revokes_session(client):
    reg = client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
    refresh = reg.json()["refresh_token"]

    res = client.post("/api/v1/auth/logout", json={"refresh_token": refresh})
    assert res.status_code == 204

    res2 = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
    assert res2.status_code == 401
