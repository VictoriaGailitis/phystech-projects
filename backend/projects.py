from typing import Annotated

from fastapi import APIRouter, Body, Depends

from db import Json
from models import Meeting, Passport, Required, Status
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
