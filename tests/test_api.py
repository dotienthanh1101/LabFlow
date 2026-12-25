import os
from datetime import timedelta
from uuid import uuid4
from concurrent.futures import ThreadPoolExecutor
import pytest
from fastapi.testclient import TestClient
from backend.db import connect, now
from backend.main import app


@pytest.fixture(scope="module")
def api():
    schema = "test_" + uuid4().hex
    with connect() as c:
        c.execute("create extension if not exists btree_gist")
        c.execute(f"create schema {schema}")
    import backend.db as db
    import backend.main as main

    def isolated():
        c = connect()
        c.execute(f"set search_path to {schema},public")
        return c

    with pytest.MonkeyPatch.context() as m:
        m.setattr(db, "connect", isolated)
        m.setattr(main, "connect", isolated)
        m.setenv("LAB_DEMO", "1")
        try:
            with TestClient(app) as client:
                yield client
        finally:
            with connect() as c:
                c.execute(f"drop schema {schema} cascade")


def login(api, role):
    assert api.post(
        "/api/login", json=dict(email=role + "@lab.edu.vn", password="LabDemo@2026")
    ).is_success


def post(api, path, code=200, **data):
    r = api.post("/api/" + path, json=data)
    assert r.status_code == code, r.text
    return r.json()


def test_auth(api):
    api.post("/api/logout")
    assert api.get("/api/state").status_code == 401
    post(api, "login", 401, email="admin@lab.edu.vn", password="bad")
    login(api, "student")
    post(api, "settings", 403, hours=2, days=1)
    assert not api.get("/api/state").json()["users"]


def slot(i=0):
    start = now().replace(second=0, microsecond=0) + timedelta(days=10, hours=i)
    return dict(
        room=1,
        size=10,
        purpose="Lab",
        start_at=start.isoformat(),
        end_at=(start + timedelta(hours=1)).isoformat(),
    )


def test_schedule(api):
    login(api, "student")
    post(api, "bookings", 422, **{**slot(), "size": 100})
    rid = post(api, "bookings", **slot())["id"]
    post(api, "bookings", 409, **slot())
    post(api, "bookings", **slot(1))
    path = f"bookings/{rid}/action"
    post(api, path, 403, status="approved")
    login(api, "staff")
    post(api, path, status="approved")
    post(api, "rooms", 409, id=1, name="Test", capacity=1)
    login(api, "student")
    assert api.get("/api/state").json()["notices"]
    post(api, path, status="cancelled")
    post(api, "bookings", **slot())


def test_race(api):
    login(api, "teacher")
    with ThreadPoolExecutor(2) as pool:
        assert sorted(
            pool.map(
                lambda _: api.post("/api/bookings", json=slot(4)).status_code, range(2)
            )
        ) == [200, 409]


def test_groups(api):
    login(api, "teacher")
    post(api, "teams", name="G1", students=[4])
    post(api, "bookings", team=1, **slot(6))
    login(api, "student")
    assert any(b["member"] for b in api.get("/api/state").json()["bookings"])


def test_loan(api):
    login(api, "student")
    data = dict(device=11, due=(now() + timedelta(days=1)).isoformat())
    rid = post(api, "loans", **data)["id"]
    path = f"loans/{rid}/action"
    post(api, "loans", 409, **data)
    login(api, "staff")
    post(api, path, 409, status="issued")
    post(api, path, status="approved")
    assert (
        api.post("/api/" + path, json=dict(status="issued", code="bad")).status_code
        == 409
    )
    for status in ["issued", "returned"]:
        assert api.post(
            "/api/" + path, json=dict(status=status, code="TB-011")
        ).is_success
    post(api, "loans", **data)


def test_incident(api):
    login(api, "student")
    rid = post(api, "incidents", kind="damage", details="Kẹt", device=12)["id"]
    post(api, "loans", 409, device=12, due=(now() + timedelta(days=1)).isoformat())
    login(api, "staff")
    for s in ["repair", "resolved"]:
        post(api, f"incidents/{rid}", status=s, note="OK")
    post(api, "loans", device=12, due=(now() + timedelta(days=1)).isoformat())


def test_admin(api):
    login(api, "admin")
    post(api, "settings", hours=5, days=9)
    post(
        api,
        "users",
        role="student",
        name="Test",
        email="test@lab.edu.vn",
        password="LabDemo@2026",
    )
    post(
        api,
        "users",
        id=5,
        role="staff",
        name="Test",
        email="test@lab.edu.vn",
        active=False,
    )
    post(api, "login", 401, email="test@lab.edu.vn", password="LabDemo@2026")
