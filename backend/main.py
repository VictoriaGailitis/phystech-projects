from contextlib import asynccontextmanager
from typing import Annotated, Literal

from fastapi import Body, Depends, FastAPI
from fastapi.staticfiles import StaticFiles

import programs
import projects
import support
from db import ROOT, Json, connect, initialize, seed
from models import Preferences, Profile
from store import Store, require, session


@asynccontextmanager
async def lifespan(app):
    initialize()
    yield


app = FastAPI(title="Физтех.Проекты", lifespan=lifespan)
DB = Annotated[Store, Depends(session, scope="function")]
for module in (projects, programs, support):
    app.include_router(module.router, prefix="/api")


@app.get("/api/health")
def health():
    with connect() as db:
        db.execute("SELECT 1")
    return {"ok": True}


@app.get("/api/dashboard")
def dashboard(s: DB):
    return s.snapshot()


@app.post("/api/profile")
def profile(data: Profile, s: DB):
    s.run(
        "UPDATE people SET profile=profile || %s WHERE id=%s",
        Json(data.model_dump()),
        s.uid,
    )
    for p in s.projects.values():
        if p["team"][:1] == [s.uid]:
            s.run(
                "UPDATE projects SET passport=passport || %s WHERE id=%s",
                Json({"founder": data.name}),
                p["id"],
            )


@app.post("/api/preferences")
def preferences(data: Preferences, s: DB):
    s.run(
        "UPDATE people SET profile=profile || %s WHERE id=%s",
        Json({"prefs": data.model_dump()}),
        s.uid,
    )


@app.post("/api/bookmarks/{action}")
def bookmark(action: Literal["star", "dismiss", "unhide"], s: DB, key: str = Body("", embed=True)):
    if action == "unhide":
        s.run("UPDATE people SET hidden='{}' WHERE id=%s", s.uid)
    else:
        require(key.startswith(str(s.uid) + "/") and len(key) < 100)
        if action == "dismiss":
            s.run(
                "UPDATE people SET hidden=array_append(hidden,%s) WHERE id=%s AND NOT (%s=ANY(hidden))",
                key,
                s.uid,
                key,
            )
        else:
            s.run(
                "UPDATE people SET stars=CASE WHEN %s=ANY(stars) THEN array_remove(stars,%s) ELSE array_append(stars,%s) END WHERE id=%s",
                key,
                key,
                key,
                s.uid,
            )


@app.post("/api/notifications/{nid}")
def read(nid: int, s: DB):
    s.run(
        "UPDATE notifications SET seen=true WHERE person=%s AND (id=%s OR %s=0)",
        s.uid,
        nid,
        nid,
    )


@app.post("/api/demo/reset")
def reset(s: DB, confirm: bool = Body(embed=True)):
    require(confirm)
    s.run(
        "TRUNCATE notifications,messages,tickets,invitations,registrations,events,respondents,studies,jobs,vacancies,project_log,members,projects,people RESTART IDENTITY"
    )
    seed(s.db)


dist = ROOT.parent / "frontend" / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="web")
