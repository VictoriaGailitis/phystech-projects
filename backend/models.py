from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Required = Annotated[str, StringConstraints(min_length=1)]
Stage = Literal["Идея", "Прототип", "Тестирование MVP", "Первые продажи", "Масштабирование"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, str_max_length=10000)


class Profile(Input):
    name: Required = Field(max_length=45)
    uni: Required
    major: str
    course: int | None = Field(ge=1, le=8)
    skills: list[str]
    bio: str
    hours: int = Field(ge=0, le=80)
    format: str
    interests: list[str]
    goals: list[str]
    open: bool
    respond: bool


class Preferences(Input):
    digest: str
    project: str
    enabled: bool
    events: bool
    matches: bool
    tests: bool


class Passport(Input):
    name: Required = Field(max_length=60)
    uni: Required
    description: Required
    stage: Stage = "Идея"
    founder: str = ""
    contact: str = ""
    country: str = "Россия"
    program: str = "Вне программы"
    cohort: str = "Без потока"
    topic: str = "ИТ"
    tech: str = ""
    staff: str = ""
    audience: str = ""
    criteria: str = ""
    exclusions: str = ""
    interview: str = ""
    problem: str = ""
    value: str = ""
    competition: str = ""
    market: str = ""
    model: str = ""
    link: str = ""
    folder: str = ""
    presentation: str = ""
    needs: list[str] = []
    visible: bool = False
    assign: int | None = None


class Status(Input):
    stage: Stage
    active: bool
    results: str
    needs: list[str]
    sale: bool
    alumni: bool


class Meeting(Input):
    day: date
    txt: Required


class Vacancy(Input):
    role: Required
    area: Required
    skills: Required
    task: Required
    hours: int = Field(ge=1, le=80)
    format: Literal["Любой", "Удалённо", "Гибрид", "Очно"]
    participation: Literal["paid", "equity", "both", "volunteer"]
    termsNote: str = Field(default="", max_length=140)
    visible: bool = False


class Job(Input):
    message: Required
    candidate: int | None = None


class Study(Input):
    title: Required
    audience: Required
    criteria: str = ""
    exclusions: str = ""
    mode: Required
    duration: int = Field(ge=1, le=300)
    count: int = Field(ge=1, le=1000)
    until: date


class Event(Input):
    title: Required = Field(max_length=95)
    desc: Required
    type: Required
    org: Required
    day: date
    time: Annotated[str, StringConstraints(pattern=r"^([01][0-9]|2[0-3]):[0-5][0-9]$")]
    place: Required
    deadline: date
    conditions: str = ""
    tags: list[str] = []


class Ticket(Input):
    kind: Literal["consult", "investor", "pilot"]
    question: Required = Field(max_length=2000)
    topic: str = ""
    amount: int | None = Field(default=None, ge=1, le=10**12)
    deck: str = ""
    partner: str = ""
    criterion: str = ""
    share: bool = False


class Message(Input):
    body: str = ""
    expert: str = ""
