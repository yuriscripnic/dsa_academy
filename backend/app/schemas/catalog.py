from datetime import datetime
from typing import Any

from pydantic import BaseModel


class ParameterOut(BaseModel):
    name: str
    type: str


class ExampleOut(BaseModel):
    args: list[Any]
    expected: Any


class HintOut(BaseModel):
    level: int
    text: str


class PatternOut(BaseModel):
    slug: str
    title: str
    description: str
    notes: list[str]
    recognition_signals: list[str]
    use_when: list[str]
    avoid_when: list[str]
    typical_complexity: str
    common_mistakes: list[str]
    order: int
    total_problems: int
    mastered: int
    solved_with_hints: int
    in_progress: int
    average_hint_level: float


class ProblemSummaryOut(BaseModel):
    slug: str
    title: str
    pattern: str
    difficulty: str
    estimated_minutes: int
    mastery_state: str


class LastAttemptOut(BaseModel):
    id: int
    mode: str
    status: str
    passed: int
    total: int
    created_at: datetime
    code: str


class ProblemDetailOut(BaseModel):
    slug: str
    title: str
    pattern: str
    difficulty: str
    estimated_minutes: int
    function_name: str
    parameters: list[ParameterOut]
    return_type: str
    time_complexity: str
    space_complexity: str
    tags: list[str]
    statement: str
    examples: list[ExampleOut]
    starter_code: str
    hints: list[HintOut]
    reference_revealed: bool
    reference_code: str | None = None
    mastery_state: str
    max_hint_level: int
    last_attempt: LastAttemptOut | None = None
