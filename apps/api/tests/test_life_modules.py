from datetime import date


def _auth_headers(client, email="life@test.mn"):
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "strongpass123", "name": "Life"},
    )
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_task_crud_flow(client):
    h = _auth_headers(client)
    created = client.post(
        "/api/v1/tasks",
        json={"title": "Дасгал хийх", "priority": "high", "due_date": str(date.today())},
        headers=h,
    )
    assert created.status_code == 201
    task_id = created.json()["id"]

    listed = client.get("/api/v1/tasks", headers=h)
    assert len(listed.json()) == 1

    done = client.patch(f"/api/v1/tasks/{task_id}", json={"status": "completed"}, headers=h)
    assert done.status_code == 200
    assert done.json()["completed_at"] is not None

    undone = client.patch(f"/api/v1/tasks/{task_id}", json={"status": "planned"}, headers=h)
    assert undone.json()["completed_at"] is None

    assert client.delete(f"/api/v1/tasks/{task_id}", headers=h).status_code == 204
    assert client.get("/api/v1/tasks", headers=h).json() == []


def test_task_ownership_isolated(client):
    h1 = _auth_headers(client, "a@test.mn")
    h2 = _auth_headers(client, "b@test.mn")
    created = client.post("/api/v1/tasks", json={"title": "Нууц"}, headers=h1)
    task_id = created.json()["id"]

    assert client.get("/api/v1/tasks", headers=h2).json() == []
    assert (
        client.patch(f"/api/v1/tasks/{task_id}", json={"title": "hack"}, headers=h2).status_code
        == 404
    )
    assert client.delete(f"/api/v1/tasks/{task_id}", headers=h2).status_code == 404


def test_habit_toggle_and_streak(client):
    h = _auth_headers(client)
    habit = client.post(
        "/api/v1/habits", json={"name": "Ном унших", "emoji": "📚"}, headers=h
    ).json()

    toggled = client.post(
        f"/api/v1/habits/{habit['id']}/toggle", json={"date": str(date.today())}, headers=h
    ).json()
    assert toggled["done_today"] is True
    assert toggled["streak"] == 1

    untoggled = client.post(
        f"/api/v1/habits/{habit['id']}/toggle", json={"date": str(date.today())}, headers=h
    ).json()
    assert untoggled["done_today"] is False
    assert untoggled["streak"] == 0


def test_goal_crud(client):
    h = _auth_headers(client)
    goal = client.post(
        "/api/v1/goals",
        json={"title": "10кг хасах", "category": "health", "target_value": 10, "unit": "кг"},
        headers=h,
    ).json()
    updated = client.patch(
        f"/api/v1/goals/{goal['id']}", json={"current_value": 4}, headers=h
    ).json()
    assert updated["current_value"] == 4
    assert client.delete(f"/api/v1/goals/{goal['id']}", headers=h).status_code == 204


def test_journal_upsert(client):
    h = _auth_headers(client)
    today = str(date.today())
    first = client.put(
        f"/api/v1/journal/{today}", json={"content": "Сайхан өдөр", "mood": 4}, headers=h
    )
    assert first.status_code == 200

    second = client.put(
        f"/api/v1/journal/{today}", json={"content": "Засварласан", "mood": 5}, headers=h
    )
    assert second.json()["content"] == "Засварласан"

    assert len(client.get("/api/v1/journal", headers=h).json()) == 1
