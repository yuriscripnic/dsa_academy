from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.schemas.catalog import ExampleOut, ParameterOut


class InterviewProblemOut(BaseModel):
    slug: str
    title: str
    difficulty: str
    estimated_minutes: int
    function_name: str
    parameters: list[ParameterOut]
    return_type: str
    statement: str
    examples: list[ExampleOut]
    starter_code: str


class InterviewMessageOut(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime


class InterviewSessionOut(BaseModel):
    id: int
    difficulty: str
    time_limit_s: int
    started_at: datetime
    finished_at: datetime | None
    status: str
    problem: InterviewProblemOut
    messages: list[InterviewMessageOut]
    report: str | None
    verdict: str | None


class InterviewSessionSummaryOut(BaseModel):
    id: int
    problem_title: str
    difficulty: str
    status: str
    started_at: datetime
    finished_at: datetime | None
    verdict: str | None


class InterviewCreateRequest(BaseModel):
    difficulty: Literal["senior", "senior_plus", "staff"]


class InterviewChatRequest(BaseModel):
    message: str
    code: str = ""


class InterviewFinishRequest(BaseModel):
    code: str = ""
