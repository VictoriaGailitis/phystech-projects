from typing import Annotated, Literal

from fastapi import APIRouter, Body, Depends

from db import Json
from models import Job, Meeting, Passport, Required, Status, Vacancy
from store import Store, find, normalize, require, session

router = APIRouter()
DB = Annotated[Store, Depends(session, scope="function")]


@router.post("/projects/{pid}")
def passport(pid: int, data: Passport, s: DB):
    require(
        not any(
            p["id"] != pid and normalize(p["name"]) == normalize(data.name)
            for p in s.projects.values()
        ),
        "Такой проект уже есть. Откройте его паспорт или уточните название.",
        409,
    )
    fields = data.model_dump(exclude={"assign"})
    if pid:
        p = s.project(pid)
        s.log(p, "Отредактировали паспорт", **fields)
    else:
        owner = data.assign if s.office else s.uid
        if owner is not None:
            require(owner != 4 and find(s.people, owner))
        fields.update(
            active=True,
            alumni=False,
            sale=False,
            results="",
            last=None,
            activities=[],
            mentor="Ирина Соколова",
        )
        pid = s.one("INSERT INTO projects(passport) VALUES (%s) RETURNING id", Json(fields))["id"]
        if owner is not None:
            s.run("INSERT INTO members(project,person) VALUES (%s,%s)", pid, owner)
            if s.office:
                s.notify(
                    owner,
                    f"Для вас подготовлен паспорт «{data.name}».",
                    "passport",
                    pid,
                    pid,
                )
        s.log({"id": pid, "team": [owner]}, "Добавили паспорт проекта")
    return {"id": pid}


@router.post("/projects/{pid}/status")
def status(pid: int, data: Status, s: DB):
    p = s.project(pid)
    fields = data.model_dump()
    if data.alumni and not p.get("exit"):
        fields["exit"] = s.today
    label = "Изменили задачи проекта" if data.stage == p["stage"] else "Новый этап — " + data.stage
    s.log(
        p,
        (label if data.active else "Приостановили работу")
        + (" · " + data.results if data.results else ""),
        **fields,
    )


@router.post("/projects/{pid}/meetings")
def meeting(pid: int, data: Meeting, s: DB):
    require(s.office)
    p = s.project(pid)
    require(str(data.day) <= s.today, "Выберите прошедшую дату", 422)
    s.run(
        "INSERT INTO project_log(project,day,message,meeting) VALUES (%s,%s,%s,true)",
        pid,
        data.day,
        data.txt,
    )
    s.log(p, "Добавили итоги встречи с трекером")


@router.post("/projects/{pid}/members/{person}")
def member(pid: int, person: int, s: DB, duty: Required | None = Body(None, embed=True)):
    p = s.project(pid)
    require(person in p["team"])
    name = find(s.people, person)["name"]
    if duty is not None:
        s.run(
            "UPDATE members SET duty=%s WHERE project=%s AND person=%s",
            duty,
            pid,
            person,
        )
        s.log(p, "Обновили задачи участника · " + name)
    else:
        require(p["team"][0] != person and (s.office or s.uid in (person, p["team"][0])))
        s.run("DELETE FROM members WHERE project=%s AND person=%s", pid, person)
        s.run(
            "UPDATE jobs SET state='Выбыл' WHERE person=%s AND state='В команде' AND vacancy IN (SELECT id FROM vacancies WHERE project=%s)",
            person,
            pid,
        )
        s.log(p, name + " покинул(а) команду")


@router.post("/projects/{pid}/vacancies")
def vacancy(pid: int, data: Vacancy, s: DB):
    p = s.project(pid)
    require(p["team"], "Сначала свяжите проект с кабинетом", 409)
    fields = dict(data.model_dump(exclude={"visible"}), date=s.today)
    v = s.one(
        "INSERT INTO vacancies(project,details) VALUES (%s,%s) RETURNING id",
        pid,
        Json(fields),
    )
    s.log(p, "Открыли поиск · " + data.role, visible=data.visible)
    return v


def close(s, p, v):
    s.run("UPDATE vacancies SET open=false WHERE id=%s", v["id"])
    s.run(
        "UPDATE jobs SET state='Позиция закрыта' WHERE vacancy=%s AND state IN ('Отклик','Приглашение')",
        v["id"],
    )
    s.log(p, "Закрыли позицию «" + v["role"] + "»")


@router.post("/vacancies/{vid}/close")
def close_position(vid: int, s: DB):
    p, v = s.vacancy(vid)
    require(s.can(p))
    close(s, p, v)


@router.post("/vacancies/{vid}/jobs")
def send(vid: int, data: Job, s: DB):
    p, v = s.vacancy(vid)
    require(not s.office and p["active"] and p["team"])
    outgoing = data.candidate is not None
    uid = data.candidate if outgoing else s.uid
    require(uid not in p["team"] and uid != 4)
    if outgoing:
        require(s.can(p) and find(s.people, uid)["open"])
    else:
        require(p["visible"])
    require(
        not any(j["vac"] == vid and j["user"] == uid and j["state"] != "Отказ" for j in s.jobs),
        "Уже есть активный запрос",
        409,
    )
    state = "Приглашение" if outgoing else "Отклик"
    job = s.one(
        "INSERT INTO jobs(vacancy,person,direction,message,state) VALUES (%s,%s,%s,%s,%s) RETURNING id",
        vid,
        uid,
        "out" if outgoing else "in",
        data.message,
        state,
    )
    s.notify(
        uid if outgoing else p["team"][0],
        f"{state} · {p['name']} · {v['role']}",
        "jobs",
        p["id"],
    )
    s.log(p, state + " · " + v["role"])
    return job


@router.post("/jobs/{jid}/{answer}")
def answer_job(jid: int, answer: Literal["yes", "no"], s: DB):
    j = find(s.jobs, jid)
    p, v = s.vacancy(j["vac"])
    uid = j["user"]
    require(not s.office and (s.can(p) or uid == s.uid))
    require(j["state"] in ("Отклик", "Приглашение"), "Запрос уже закрыт", 409)
    state = "Отказ"
    if answer == "yes":
        require((j["dir"] == "out" and uid == s.uid) or (j["dir"] == "in" and s.can(p)))
        require(uid not in p["team"], "Участник уже в команде", 409)
        close(s, p, v)
        state = "В команде"
        s.run(
            "INSERT INTO members(project,person,duty) VALUES (%s,%s,%s)",
            p["id"],
            uid,
            v["role"] + " · " + v["task"],
        )
        s.run(
            "UPDATE jobs SET state='Позиция закрыта' WHERE person=%s AND state IN ('Отклик','Приглашение') AND vacancy IN (SELECT id FROM vacancies WHERE project=%s)",
            uid,
            p["id"],
        )
        s.log(
            dict(p, team=p["team"] + [uid]),
            find(s.people, uid)["name"] + " принят(а) на позицию «" + v["role"] + "»",
        )
    s.run(
        "UPDATE jobs SET state=%s, joined=%s WHERE id=%s",
        state,
        s.today if answer == "yes" else None,
        jid,
    )
    s.notify(
        p["team"][0] if uid == s.uid else uid,
        f"{p['name']} · {v['role']} — {state}",
        "jobs",
        p["id"],
    )
