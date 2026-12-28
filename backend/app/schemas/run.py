from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel

from app.schemas.profile import ProfileOut


class RunRequest(BaseModel):
    code: str
    mode: Literal["run", "submit"]


class CaseOut(BaseModel):
    name: str
    visible: bool
    passed: bool
    duration_ms: int
    error_type: str | None = None
    error_message: str | None = None
    expected: Any | None = None
    actual: Any | None = None
    traceback: str | None = None


class RunSummaryOut(BaseModel):
    total: int
    passed: int
    failed: int
    duration_ms: int


class ProgressOut(BaseModel):
    problem_slug: str
    mastery_state: str
    best_solve_hint_level: int | None
    max_hint_level: int
    solve_count: int
    first_solved_at: datetime | None


class RunErrorOut(BaseModel):
    type: str
    message: str
    traceback: str | None = None


class RunResponse(BaseModel):
    attempt_id: int
    status: str
    cases: list[CaseOut]
    summary: RunSummaryOut
    xp_awarded: int
    mistake_type: str | None
    profile: ProfileOut
    progress: ProgressOut
    error: RunErrorOut | None = None


class MistakeRequest(BaseModel):
    attempt_id: int
    type: str
    note: str | None = None


class MistakeOut(BaseModel):
    id: int
    problem_slug: str
    attempt_id: int | None
    type: str
    source: str
    note: str | None
