import os
from concurrent.futures import ThreadPoolExecutor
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


def test_team_terms_and_application(api):
    data = {
        "role": "Разработчик",
        "area": "Разработка",
        "skills": "Python",
        "task": "Разработка",
        "hours": 5,
        "format": "Любой",
        "visible": True,
    }
    post(api, 0, "projects/1/vacancies", 422, **data)
    vid = post(api, 0, "projects/1/vacancies", participation="paid", termsNote="100 ₽", **data)[
        "id"
    ]
    card = project(state(api, 6))
    assert "contact" not in card and card["vacancies"][0]["termsNote"] == "100 ₽"
    job = post(api, 6, f"vacancies/{vid}/jobs", message="Отклик")["id"]
    post(api, 6, f"vacancies/{vid}/jobs", 409, message="Повтор")
    post(api, 6, f"jobs/{job}/yes", 403)
    post(api, 0, f"jobs/{job}/yes")
    p = project(state(api))
    assert 6 in p["team"] and not p["vacancies"][0]["open"]
    post(api, 0, "projects/1/members/6", duty="Работа с видео")
    assert project(state(api))["duties"]["6"] == "Работа с видео"
    post(api, 0, "projects/1/members/6")
    assert 6 not in project(state(api))["team"]
    assert state(api)["jobs"][0]["state"] == "Выбыл"


def test_competing_acceptances(api):
    ids = [
        post(api, 0, "vacancies/101/jobs", candidate=u, message="Приглашение")["id"] for u in [6, 8]
    ]

    def accept(pair):
        uid, jid = pair
        return api.post(f"/api/jobs/{jid}/yes", headers={"X-Actor": str(uid)}).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(accept, zip([6, 8], ids, strict=False))) == [200, 409]
    assert len(project(state(api))["team"]) == 4


@pytest.mark.parametrize(
    "kind,details",
    [
        ("consult", {"topic": "Разработка"}),
        ("pilot", {"partner": "Завод", "criterion": "95%"}),
        ("investor", {"amount": 1000000, "share": True}),
    ],
)
def test_support(api, kind, details):
    tid = post(api, 0, "projects/1/tickets", kind=kind, question="Помогите", **details)["id"]
    path = f"tickets/{tid}/"
    assert not state(api, 6)["support"]
    post(api, 0, path + "work", 403)
    post(api, 4, path + "work")
    post(api, 4, path + "ask", body="Какие сроки?")
    post(api, 0, path + "note", body="Месяц")
    post(api, 0, path + "finish", 409)
    post(api, 4, path + "reply", body="Предлагаем встречу")
    post(api, 0, path + "finish", body="Готово")
    post(api, 4, path + "reply", 409, body="Ещё")
    r = state(api, 4)["support"][0]
    assert r["graduate"] and r["state"] == "done"
    assert [h["by"] for h in r["history"]] == [0, 4, 4, 0, 4, 0]
    assert r["history"][-1]["body"] == "Готово"
    second = post(api, 0, "projects/1/tickets", kind=kind, question="Ещё вопрос", **details)
    post(api, 0, "tickets/" + str(second["id"]) + "/close")
    assert state(api)["support"][0]["state"] == "closed"


def test_research(api):
    p = project(state(api))
    tid = post(
        api,
        0,
        "projects/1/studies",
        title="Тест",
        audience=p["audience"],
        exclusions=p["exclusions"],
        count=1,
        duration=15,
        mode="Опрос",
        until=str(date.today() + timedelta(days=5)),
    )["id"]
    path = f"studies/{tid}/"
    assert 11 in state(api)["tests"][0]["matches"]
    post(api, 11, path + "respond/yes", 403)
    post(api, 0, path + "invite", users=[11, 2])
    post(api, 0, path + "done/11", 403)
    post(api, 11, path + "respond/yes")
    post(api, 2, path + "respond/yes", 409)
    post(api, 0, path + "done/11")
    post(api, 0, path + "finish", result="Вывод")
    assert project(state(api))["interview"] == "Вывод"


def test_programs_and_preferences(api):
    day = str(date.today() + timedelta(days=5))
    data = {
        "title": "Форум",
        "desc": "Питчи",
        "type": "Питч",
        "org": "ОСП",
        "day": day,
        "deadline": day,
        "time": "12:00",
        "place": "Онлайн",
        "tags": ["Компьютерное зрение"],
    }
    post(api, 0, "events", 403, **data)
    eid = post(api, 4, "events", **data)["id"]
    path = f"events/{eid}/"
    post(api, 4, path + "invite", targets=[1])
    post(api, 4, path + "invite", 409, targets=[1])
    post(api, 0, path + "register", project=1)
    post(api, 0, path + "register", 409, project=1)
    post(api, 0, path + "cancel")
    post(api, 4, "events/9/attendance", users=[5])
    assert [r["user"] for r in state(api, 4)["regs"] if r["attended"]] == [5]
    post(api, 0, "bookmarks/star", key="0/event/1")
    post(api, 0, "bookmarks/dismiss", key="0/1/event/2")
    assert state(api)["stars"] == ["0/event/1"]
    post(api, 0, "bookmarks/unhide")
    assert not state(api)["hidden"]
    post(api, 0, "notifications/0")
    assert all(n["read"] for n in state(api)["notifications"])
