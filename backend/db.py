import json
import os
import re
from datetime import timedelta
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb as Json

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT.parent / ".env")
LOCK = 650824
DEMO = json.loads((ROOT / "demo.json").read_text(encoding="utf-8"))


def connect():
    dsn = os.getenv("DATABASE_URL", "")
    if not dsn and not (os.getenv("PGHOST") and os.getenv("PGDATABASE")):
        raise RuntimeError("Укажите DATABASE_URL в .env или настройте PGHOST и PGDATABASE")
    return psycopg.connect(dsn, row_factory=dict_row, connect_timeout=5)


def initialize():
    with connect() as db:
        db.execute("SELECT pg_advisory_xact_lock(%s)", (LOCK,))
        db.execute("CREATE TABLE IF NOT EXISTS schema_versions (name text PRIMARY KEY)")
        for file in sorted((ROOT / "migrations").glob("*.sql")):
            if not db.execute(
                "SELECT 1 FROM schema_versions WHERE name=%s", (file.name,)
            ).fetchone():
                db.execute(file.read_text(encoding="utf-8"))
                db.execute("INSERT INTO schema_versions VALUES (%s)", (file.name,))
        if not db.execute("SELECT 1 FROM people LIMIT 1").fetchone():
            seed(db)


def seed(db):
    today = db.execute("SELECT CURRENT_DATE AS d").fetchone()["d"]
    data = json.loads(
        re.sub(
            r"@day:(-?\d+)",
            lambda m: (today + timedelta(days=int(m[1]))).isoformat(),
            json.dumps(DEMO),
        )
    )
    for u in data["people"]:
        db.execute("INSERT INTO people(id,profile) VALUES (%s,%s)", (u.pop("id"), Json(u)))
    for p in data["projects"]:
        pid = p.pop("id")
        team, logs, vacs = p.pop("team"), p.pop("logs"), p.pop("vacancies")
        db.execute("INSERT INTO projects VALUES (%s,%s)", (pid, Json(p)))
        for uid in team:
            db.execute("INSERT INTO members(project,person) VALUES (%s,%s)", (pid, uid))
        for log in reversed(logs):
            db.execute(
                "INSERT INTO project_log(project,day,message) VALUES (%s,%s,%s)",
                (pid, log["day"], log["msg"]),
            )
        for v in vacs:
            db.execute(
                "INSERT INTO vacancies(id,project,open,details) VALUES (%s,%s,%s,%s)",
                (v.pop("id"), pid, v.pop("open"), Json(v)),
            )
    for t in data["tests"]:
        tid = t.pop("id")
        invited = t.pop("invited")
        for key in ("agreed", "done", "closed"):
            t.pop(key)
        db.execute(
            "INSERT INTO studies(id,project,details) VALUES (%s,%s,%s)",
            (tid, t.pop("pid"), Json(t)),
        )
        for uid in invited:
            db.execute("INSERT INTO respondents(study,person) VALUES (%s,%s)", (tid, uid))
    for e in data["events"]:
        db.execute("INSERT INTO events VALUES (%s,%s)", (e.pop("id"), Json(e)))
    for r in data["regs"]:
        db.execute(
            "INSERT INTO registrations(event,person,project,attended) VALUES (%s,%s,%s,%s)",
            (r["event"], r["user"], r.get("project"), r.get("attended", False)),
        )
    for n in data["notifications"]:
        db.execute(
            "INSERT INTO notifications(person,text,link) VALUES (%s,%s,%s)",
            (n["user"], n["text"], n["link"]),
        )


if __name__ == "__main__":
    initialize()
