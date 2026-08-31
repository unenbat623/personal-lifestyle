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


def test_google_auth_new_user_and_token(client):
    token_payload = "test_google:sub=google-12345,email=guser@example.com,name=Google User,picture=https://lh3.google.com/pic.jpg,email_verified=true"
    res = client.post("/api/v1/auth/google", json={"id_token": token_payload})
    assert res.status_code == 200
    body = res.json()
    assert "access_token" in body
    assert "refresh_token" in body

    # Verify user profile
    me_res = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me_res.status_code == 200
    me_data = me_res.json()
    assert me_data["email"] == "guser@example.com"
    assert me_data["name"] == "Google User"
    assert me_data["role"] == "user"
    assert me_data["auth_provider"] == "google"
    assert me_data["avatar_url"] == "https://lh3.google.com/pic.jpg"


def test_google_auth_links_existing_email(client):
    # Register regular email account
    client.post("/api/v1/auth/register", json={"email": "existing@example.com", "password": "password123", "name": "Existing"})

    # Sign in with same email via Google
    token_payload = "test_google:sub=google-99999,email=existing@example.com,name=Existing,picture=https://lh3.google.com/p.png,email_verified=true"
    res = client.post("/api/v1/auth/google", json={"id_token": token_payload})
    assert res.status_code == 200
    body = res.json()

    me_res = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "existing@example.com"


def test_admin_role_authorization(client, db_session):
    from app.models.user import User
    from sqlalchemy import select

    # Register standard user
    reg = client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
    access = reg.json()["access_token"]

    # Non-admin cannot list all users
    res = client.get("/api/v1/users", headers={"Authorization": f"Bearer {access}"})
    assert res.status_code == 403

    # Promote to admin via test db_session
    user = db_session.scalar(select(User).where(User.email == REGISTER_PAYLOAD["email"]))
    user.role = "admin"
    db_session.commit()

    # Now admin can list all users
    res_admin = client.get("/api/v1/users", headers={"Authorization": f"Bearer {access}"})
    assert res_admin.status_code == 200
    users = res_admin.json()
    assert len(users) >= 1


def test_password_reset_flow(client):
    # 1. Register user
    client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)

    # 2. Request forgot password
    res = client.post("/api/v1/auth/forgot-password", json={"email": REGISTER_PAYLOAD["email"]})
    assert res.status_code == 200
    reset_token = res.json()["reset_token"]
    assert reset_token

    # 3. Reset password
    res_reset = client.post(
        "/api/v1/auth/reset-password",
        json={
            "email": REGISTER_PAYLOAD["email"],
            "token": reset_token,
            "new_password": "brandnewpassword999",
        },
    )
    assert res_reset.status_code == 200

    # 4. Old password fails
    res_old = client.post(
        "/api/v1/auth/login",
        json={"email": REGISTER_PAYLOAD["email"], "password": REGISTER_PAYLOAD["password"]},
    )
    assert res_old.status_code == 401

    # 5. New password succeeds
    res_new = client.post(
        "/api/v1/auth/login",
        json={"email": REGISTER_PAYLOAD["email"], "password": "brandnewpassword999"},
    )
    assert res_new.status_code == 200
