import os
from datetime import date, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from psycopg import sql
from psycopg.conninfo import make_conninfo

from db import connect, initialize
from main import app


@pytest.fixture()
def api(monkeypatch):
    # No public tables on the search path. Even reset operates in an isolated schema.
    name = "test_" + uuid4().hex
    schema = sql.Identifier(name)
    with connect() as db:
        db.execute(sql.SQL("CREATE SCHEMA {}").format(schema))
    try:
        with monkeypatch.context() as scoped:
            scoped.setenv(
                "DATABASE_URL",
                make_conninfo(os.environ["DATABASE_URL"], options="-c search_path=" + name),
            )
            with TestClient(app) as client:
                yield client
    finally:
        with connect() as db:
            db.execute(sql.SQL("DROP SCHEMA {} CASCADE").format(schema))


def post(api, actor, path, expected=200, **body):
    res = api.post("/api/" + path, headers={"X-Actor": str(actor)}, json=body)
    assert res.status_code == expected, res.text
    return res.json()


def state(api, actor=0):
    response = api.get("/api/dashboard", headers={"X-Actor": str(actor)})
    assert response.status_code == 200
    return response.json()


def project(data, pid=1):
    return next(p for p in data["projects"] if p["id"] == pid)


def test_import_and_bootstrap(api):
    assert api.get("/api/health").json() == {"ok": True}
    assert api.get("/api/dashboard").status_code == 422
    assert len(state(api)["people"]) == 12
    data = {"name": "Модуль", "uni": "МФТИ", "description": "Новый проект", "assign": 0}
    pid = post(api, 4, "projects/0", **data)["id"]
    initialize()
    assert project(state(api), pid)["team"] == [0]
    assert project(state(api), pid)["last"] is None
    post(api, 4, "projects/0", 409, **data)
    post(api, 6, f"projects/{pid}", 403, **data)
    post(
        api, 4, f"projects/{pid}/meetings", day=str(date.today() - timedelta(days=1)), txt="Задачи"
    )
    assert project(state(api), pid)["meetings"][0]["txt"] == "Задачи"
    post(api, 0, "demo/reset", confirm=True)
    assert len(state(api)["projects"]) == 8
