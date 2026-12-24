from typing import Annotated, Literal

from fastapi import APIRouter, Body, Depends

from models import Required, Study
from store import Json, Store, find, matches, require, session

DB = Annotated[Store, Depends(session, scope="function")]
router = APIRouter()


@router.post("/projects/{pid}/studies")
def study(pid: int, data: Study, s: DB):
    p = s.project(pid)
    require(str(data.until) >= s.today, "Выберите будущую дату", 422)
    row = s.one(
        "INSERT INTO studies(project,details) VALUES (%s,%s) RETURNING id",
        pid,
        Json(data.model_dump(mode="json")),
    )
    s.log(p, "Начали набор респондентов · " + data.title)
    return row


def current(t, s):
    require(
        not t["closed"] and t["until"] >= s.today and len(t["agreed"]) < t["count"],
        "Набор завершён",
        409,
    )


@router.post("/studies/{tid}/invite")
def invite(tid: int, s: DB, users: list[int] = Body(embed=True)):
    t = find(s.tests, tid)
    p = s.project(t["pid"])
    current(t, s)
    ids = set(matches(t, p, s.people)).intersection(users).difference(t["invited"])
    require(ids, "Нет новых подходящих участников", 409)
    for uid in ids:
        s.run("INSERT INTO respondents(study,person) VALUES (%s,%s)", tid, uid)
        s.notify(uid, "Вас пригласили на исследование «" + t["title"] + "»", "tests", p["id"])
    s.log(p, "Пригласили участников на исследование «" + t["title"] + "»")


@router.post("/studies/{tid}/respond/{answer}")
def respond(tid: int, answer: Literal["yes", "no"], s: DB):
    t = find(s.tests, tid)
    current(t, s)
    require(s.uid in t["invited"] and s.uid not in t["agreed"] + t["declined"])
    agree = answer == "yes"
    s.run(
        "UPDATE respondents SET status=%s WHERE study=%s AND person=%s",
        "agreed" if agree else "declined",
        tid,
        s.uid,
    )
    p = s.projects[t["pid"]]
    s.notify(
        p["team"][0] if p["team"] else 4,
        s.me["name"]
        + (" участвует в исследовании" if agree else " отказался от участия")
        + " «"
        + t["title"]
        + "»",
        "tests",
        p["id"],
    )


@router.post("/studies/{tid}/done/{person}")
def done(tid: int, person: int, s: DB):
    t = find(s.tests, tid)
    p = s.project(t["pid"])
    require(not t["closed"] and person in t["agreed"] and person not in t["done"])
    s.run("UPDATE respondents SET status='done' WHERE study=%s AND person=%s", tid, person)
    s.log(p, "Проведено интервью · " + t["title"])


@router.post("/studies/{tid}/finish")
def finish(tid: int, s: DB, result: Required = Body(embed=True)):
    t = find(s.tests, tid)
    p = s.project(t["pid"])
    require(not t["closed"] and result.strip(), "Проверьте результат исследования", 409)
    s.run("UPDATE studies SET result=%s WHERE id=%s", result, tid)
    s.log(p, "Завершили исследование · " + t["title"] + " · " + result, interview=result)
