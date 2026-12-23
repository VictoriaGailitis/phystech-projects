"""A short transaction per request. Assemble the demo read model from relational rows."""

import re

from fastapi import Header, HTTPException, Request

from db import DEMO, LOCK, Json, connect


def require(condition, message="Действие недоступно", status=403):
    if not condition:
        raise HTTPException(status, message)


def find(items, key):
    item = next((x for x in items if x["id"] == key), None)
    require(item, "Запись не найдена", 404)
    return item


def normalize(text):
    return text.strip().lower().replace("ё", "е")


def matches(test, project, people):
    tokens = [w[:5] for w in re.findall("[а-яa-z0-9+]{4,}", normalize(test["audience"]))]
    bad = [normalize(w) for w in re.split("[,;\n]", test["exclusions"]) if len(w.strip()) > 2]
    for u in people:
        if not u["respond"] or u["id"] in project["team"] + test["declined"]:
            continue
        description = normalize(
            " ".join(
                [
                    u["name"],
                    u["role"],
                    u["major"],
                    u["bio"],
                    *u["skills"],
                    *u["interests"],
                    u["uni"],
                    "студент",
                ]
            )
        )
        if (not tokens or any(t in description for t in tokens)) and not any(
            w in description for w in bad
        ):
            yield u["id"]


class Store:
    def __init__(self, db, uid):
        self.db = db
        self.uid = uid
        self.office = uid == 4
        self.today = self.one("SELECT CURRENT_DATE::text AS day")["day"]
        self.people = [
            dict(row["profile"], id=row["id"])
            for row in self.rows("SELECT id,profile FROM people ORDER BY id")
        ]
        self.me = find(self.people, uid)
        self.projects = {
            row["id"]: dict(
                row["passport"],
                id=row["id"],
                team=[],
                duties={},
                logs=[],
                meetings=[],
                vacancies=[],
            )
            for row in self.rows("SELECT * FROM projects ORDER BY id DESC")
        }
        for m in self.rows("SELECT * FROM members ORDER BY joined"):
            p = self.projects[m["project"]]
            p["team"].append(m["person"])
            if m["duty"]:
                p["duties"][str(m["person"])] = m["duty"]
        for v in self.rows("SELECT * FROM vacancies ORDER BY id DESC"):
            self.projects[v["project"]]["vacancies"].append(
                dict(v["details"], id=v["id"], open=v["open"])
            )
        self.events = [
            dict(e["details"], id=e["id"])
            for e in self.rows("SELECT * FROM events ORDER BY id DESC")
        ]
        self.tests = [
            dict(
                t["details"],
                id=t["id"],
                pid=t["project"],
                closed=t["result"] is not None,
                result=t["result"],
                invited=[],
                agreed=[],
                declined=[],
                done=[],
            )
            for t in self.rows("SELECT * FROM studies ORDER BY id DESC")
        ]
        by_id = {t["id"]: t for t in self.tests}
        for r in self.rows("SELECT * FROM respondents ORDER BY person"):
            t = by_id[r["study"]]
            t["invited"].append(r["person"])
            if r["status"] != "invited":
                t[r["status"]].append(r["person"])
            if r["status"] == "done":
                t["agreed"].append(r["person"])
        self.tickets = [
            dict(r.pop("details"), **r)
            for r in self.rows(
                'SELECT id,project pid, author "user",kind,state,graduate,day,details FROM tickets ORDER BY id DESC'
            )
        ]
        self.jobs = self.rows(
            'SELECT j.id, j.person "user", j.vacancy vac, v.project pid, direction dir, message,state,joined FROM jobs j JOIN vacancies v ON j.vacancy=v.id ORDER BY j.id DESC'
        )

    def rows(self, sql, *params):
        return self.db.execute(sql, params).fetchall()

    def one(self, sql, *params):
        return self.db.execute(sql, params).fetchone()

    def run(self, sql, *params):
        self.db.execute(sql, params)

    def can(self, p):
        return self.office or self.uid in p["team"]

    def project(self, pid):
        p = self.projects.get(pid)
        require(p, "Проект не найден", 404)
        require(self.can(p))
        return p

    def vacancy(self, vid):
        for p in self.projects.values():
            for v in p["vacancies"]:
                if v["id"] == vid:
                    require(v["open"], "Позиция закрыта", 409)
                    return p, v
        raise HTTPException(404, "Позиция не найдена")

    def notify(self, user, text, link, pid=None, target=None, invite=False):
        self.run(
            "INSERT INTO notifications(person,text,link,project,target,invitation) VALUES (%s,%s,%s,%s,%s,%s)",
            user,
            text,
            link,
            pid,
            target,
            invite,
        )

    def log(self, p, message, **updates):
        updates["updated"] = self.today
        if self.uid in p["team"]:
            updates["last"] = self.today
            updates["activities"] = sorted({*p.get("activities", []), self.today})
        self.run(
            "UPDATE projects SET passport=passport || %s WHERE id=%s",
            Json(updates),
            p["id"],
        )
        self.run("INSERT INTO project_log(project,message) VALUES (%s,%s)", p["id"], message)

    def demand(self, project):
        """Use the same topics for recommendations and event invitation eligibility."""
        tags = {"consult": "Консультация", "investor": "Инвестиции", "pilot": "Пилотный проект"}
        support = []
        for ticket in self.tickets:
            if ticket["pid"] == project["id"] and ticket["state"] not in ("done", "closed"):
                support.append(tags[ticket["kind"]])
                if ticket.get("topic"):
                    support.append(ticket["topic"])
        topics = support + [v["area"] for v in project["vacancies"] if v["open"]]
        if any(
            t["pid"] == project["id"]
            and not t["closed"]
            and t["until"] >= self.today
            and len(t["agreed"]) < t["count"]
            for t in self.tests
        ):
            topics.append("Интервью и тесты")
        return list(dict.fromkeys(support)), list(dict.fromkeys(topics + project["needs"]))

    def snapshot(self):
        for row in self.rows(
            "SELECT project,day,message,meeting FROM project_log ORDER BY id DESC"
        ):
            p = self.projects[row["project"]]
            if row["meeting"]:
                p["meetings"].append({"day": row["day"], "txt": row["message"]})
            else:
                p["logs"].append({"day": row["day"], "msg": row["message"]})
        tickets = {
            r["id"]: dict(r, history=[]) for r in self.tickets if self.can(self.projects[r["pid"]])
        }
        for row in self.rows('SELECT ticket, author "by",day,label,body FROM messages ORDER BY id'):
            tid = row.pop("ticket")
            if tid in tickets:
                tickets[tid]["history"].append(row)
        projects = []
        for p in self.projects.values():
            if self.can(p):
                p["supportTopics"], p["topics"] = self.demand(p)
                projects.append(p)
            else:
                card = {
                    k: p[k]
                    for k in (
                        "id",
                        "name",
                        "uni",
                        "active",
                        "visible",
                        "stage",
                        "topic",
                    )
                }
                card.update(team=[], teamSize=len(p["team"]), vacancies=[], needs=[])
                if (
                    p["visible"]
                    and p["active"]
                    or any(j["pid"] == p["id"] and j["user"] == self.uid for j in self.jobs)
                ):
                    card.update(description=p["description"], vacancies=p["vacancies"])
                projects.append(card)
        tests = []
        for t in self.tests:
            p = self.projects[t["pid"]]
            if self.can(p):
                tests.append(dict(t, matches=list(matches(t, p, self.people))))
            elif self.uid in t["invited"]:
                copy = dict(t, matches=[], full=len(t["agreed"]) >= t["count"])
                for key in ("invited", "agreed", "done", "declined"):
                    copy[key] = [i for i in t[key] if i == self.uid]
                tests.append(copy)
        return dict(
            **self.one("SELECT stars,hidden FROM people WHERE id=%s", self.uid),
            people=self.people,
            projects=projects,
            events=self.events,
            experts=DEMO["experts"],
            support=list(tickets.values()),
            tests=tests,
            jobs=[
                j for j in self.jobs if j["user"] == self.uid or self.can(self.projects[j["pid"]])
            ],
            regs=self.rows(
                'SELECT event,person "user",project,attended,registered_at AS at FROM registrations WHERE %s OR person=%s OR project IN (SELECT project FROM members WHERE person=%s)',
                self.office,
                self.uid,
                self.uid,
            ),
            invitations=self.rows(
                "SELECT event, ARRAY[person] users, ARRAY[project] ids, sent_at AS at FROM invitations"
            )
            if self.office
            else [],
            notifications=self.rows(
                'SELECT id, text,link,project pid,target,invitation,seen "read" FROM notifications WHERE person=%s ORDER BY id DESC',
                self.uid,
            ),
        )


def session(request: Request, x_actor: int = Header()):
    # Serialize demo writes, including reset, to check transitions against current rows.
    with connect() as db:
        if request.method == "GET":
            db.execute("SELECT pg_advisory_xact_lock_shared(%s)", (LOCK,))
        else:
            db.execute("SELECT pg_advisory_xact_lock(%s)", (LOCK,))
        yield Store(db, x_actor)
