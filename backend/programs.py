from typing import Annotated, Literal

from fastapi import APIRouter, Body, Depends

from models import Event, Required, Study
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


@router.post("/events")
def publish(data: Event, s: DB):
    require(s.office)
    require(
        s.today <= str(data.deadline) <= str(data.day),
        "Завершите регистрацию до начала события",
        422,
    )
    fields = dict(data.model_dump(mode="json"), created=True, img="event3.jpg")
    return s.one("INSERT INTO events(details) VALUES (%s) RETURNING id", Json(fields))


@router.post("/events/{eid}/invite")
def invite_to_event(eid: int, s: DB, targets: list[int] = Body(embed=True)):
    require(s.office)
    e = find(s.events, eid)
    require(e["deadline"] >= s.today, "Приём заявок закрыт", 409)
    sent = 0
    for pid in targets:
        p = s.project(pid)
        if not p["active"] or not p["team"]:
            continue
        topics = s.demand(p)[1]
        topic = next((t for t in topics if t in e["tags"]), None)
        if not topic:
            continue
        uid = p["team"][0]
        if s.one("SELECT 1 FROM registrations WHERE event=%s AND person=%s", eid, uid):
            continue
        if s.one(
            "INSERT INTO invitations(event,person,project) VALUES (%s,%s,%s) ON CONFLICT DO NOTHING RETURNING person",
            eid,
            uid,
            pid,
        ):
            sent += 1
            s.notify(
                uid,
                f"{p['name']} · По задаче «{topic}» команде подходит «{e['title']}». Встреча {ru(e['day'])}, регистрация до {ru(e['deadline'])}.",
                "event",
                pid,
                eid,
                True,
            )
    require(sent, "Выберите команду, которая ещё не получала приглашение", 409)


def ru(value):
    months = (
        "января февраля марта апреля мая июня июля августа сентября октября ноября декабря".split()
    )
    _, month, day = map(int, value.split("-"))
    return f"{day} {months[month - 1]}"


@router.post("/events/{eid}/register")
def register(eid: int, s: DB, project: int = Body(embed=True)):
    e = find(s.events, eid)
    require(not s.office and e["deadline"] >= s.today)
    p = s.project(project) if project else None
    require(
        s.one(
            "INSERT INTO registrations(event,person,project) VALUES (%s,%s,%s) ON CONFLICT DO NOTHING RETURNING event",
            eid,
            s.uid,
            project or None,
        ),
        "Вы уже зарегистрированы",
        409,
    )
    if p:
        s.log(p, "Регистрация на «" + e["title"] + "»")
    s.notify(s.uid, "Регистрация подтверждена · " + e["title"], "event", project or None, eid)


@router.post("/events/{eid}/cancel")
def cancel(eid: int, s: DB):
    require(find(s.events, eid)["day"] >= s.today)
    s.run("DELETE FROM registrations WHERE event=%s AND person=%s", eid, s.uid)


@router.post("/events/{eid}/attendance")
def attendance(eid: int, s: DB, users: list[int] = Body(embed=True)):
    require(s.office and find(s.events, eid)["day"] < s.today)
    s.run("UPDATE registrations SET attended=person=ANY(%s) WHERE event=%s", users, eid)
