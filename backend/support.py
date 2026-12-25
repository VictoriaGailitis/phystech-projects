from typing import Annotated, Literal

from fastapi import APIRouter, Depends

from models import Message, Ticket
from store import Json, Store, find, require, session

router = APIRouter()
DB = Annotated[Store, Depends(session, scope="function")]
SERVICES = {
    "consult": ("Консультация", "Консультация состоялась"),
    "investor": ("Поиск инвесторов", "Состоялась встреча с инвестором"),
    "pilot": ("Поиск партнёров для пилота", "Пилот начался"),
}


def record(s, p, tid, kind, state, label, body=""):
    s.run("UPDATE tickets SET state=%s WHERE id=%s", state, tid)
    s.run(
        "INSERT INTO messages(ticket,author,label,body) VALUES (%s,%s,%s,%s)",
        tid,
        s.uid,
        label,
        body,
    )
    s.run(
        "UPDATE notifications SET seen=true WHERE person=%s AND link='support' AND target=%s",
        s.uid,
        tid,
    )
    text = SERVICES[kind][0] + " · " + label
    s.log(p, text)
    for uid in p["team"] if s.office else [4]:
        s.notify(uid, p["name"] + " · " + text, "support", p["id"], tid)
    return {"id": tid, "label": label}


@router.post("/projects/{pid}/tickets")
def create_ticket(pid: int, data: Ticket, s: DB):
    p = s.project(pid)
    require(not s.office)
    if data.kind == "pilot":
        require(data.partner and data.criterion, "Укажите площадку и критерий успеха", 422)
    if data.kind == "investor":
        require(data.amount, "Укажите сумму", 422)
    if data.kind == "consult":
        require(data.topic, "Укажите тему", 422)
    fields = data.model_dump(exclude={"kind"})
    tid = s.one(
        "INSERT INTO tickets(project,author,kind,state,graduate,details) VALUES (%s,%s,%s,'new',%s,%s) RETURNING id",
        pid,
        s.uid,
        data.kind,
        p["alumni"],
        Json(fields),
    )["id"]
    return record(s, p, tid, data.kind, "new", "Запрос отправлен в ОСП")


@router.post("/tickets/{tid}/{action}")
def transition(
    tid: int,
    action: Literal["work", "ask", "reply", "note", "close", "finish"],
    data: Message,
    s: DB,
):
    r = find(s.tickets, tid)
    p = s.project(r["pid"])
    kind, state = r["kind"], r["state"]
    require(s.office == (action in ("work", "ask", "reply")))
    require(state not in ("done", "closed"), "Запрос уже закрыт", 409)
    if action in ("note", "ask", "reply"):
        require(data.body, "Введите сообщение", 422)
    body = data.body
    if action == "reply" and kind == "consult" and data.expert:
        body = data.expert + "\n" + body
    allowed, next_state, label = {
        "work": (state == "new", "work", "ОСП взял запрос в работу"),
        "ask": (state == "work", "ask", "ОСП просит уточнить детали"),
        "reply": (state != "new", "reply", "Ответ ОСП"),
        "note": (True, "new" if state == "new" else "work", "Команда дополнила запрос"),
        "close": (True, "closed", "Команда закрыла запрос без результата"),
        "finish": (state == "reply", "done", SERVICES[kind][1]),
    }[action]
    require(allowed, "Статус обращения изменился", 409)
    return record(s, p, tid, kind, next_state, label, body)
