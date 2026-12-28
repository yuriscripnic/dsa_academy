"""Pydantic models for authored problem content."""

from typing import Any, Literal

from pydantic import BaseModel, Field

Difficulty = Literal["beginner", "intermediate", "advanced"]
CompareMode = Literal["exact", "prefix_using_result"]
QuizOptionKind = Literal["wrong", "brute", "interview"]


class ParameterSpec(BaseModel):
    name: str
    type: str


class PatternContent(BaseModel):
    slug: str
    title: str
    description: str
    notes: list[str] = Field(default_factory=list)
    recognition_signals: list[str]
    use_when: list[str]
    avoid_when: list[str]
    typical_complexity: str
    common_mistakes: list[str]
    order: int


class ProblemMeta(BaseModel):
    slug: str
    title: str
    pattern: str
    difficulty: Difficulty
    estimated_minutes: int = Field(gt=0)
    function_name: str
    parameters: list[ParameterSpec]
    return_type: str
    time_complexity: str
    space_complexity: str
    tags: list[str] = Field(default_factory=list)


class Hint(BaseModel):
    level: int = Field(ge=1, le=4)
    text: str = Field(min_length=1)


class ArgCheck(BaseModel):
    arg_index: int = Field(ge=0)
    compare: CompareMode
    expected: Any


class TestCase(BaseModel):
    name: str
    args: list[Any]
    expected: Any
    visible: bool = False
    check_args_after: list[ArgCheck] = Field(default_factory=list)


class Problem(BaseModel):
    meta: ProblemMeta
    statement: str
    hints: list[Hint]
    tests: list[TestCase]
    reference_code: str
    starter_code: str


class QuizOption(BaseModel):
    text: str = Field(min_length=1)
    kind: QuizOptionKind


class QuizQuestion(BaseModel):
    id: str
    pattern: str
    prompt: str = Field(min_length=1)
    options: list[QuizOption]
    explanation: str = Field(min_length=1)


class Technique(BaseModel):
    slug: str = Field(min_length=1)
    name: str = Field(min_length=1)
    aliases: list[str] = Field(default_factory=list)
    summary: str = Field(min_length=1)
    when_to_use: list[str] = Field(min_length=1)
    explanation: str = Field(min_length=1)
    example_code: str = Field(min_length=1)
    complexity: str = Field(min_length=1)
    pitfalls: list[str] = Field(default_factory=list)
    patterns: list[str] = Field(default_factory=list)
    projects: list[str] = Field(default_factory=list)
    order: int


class ContentBundle(BaseModel):
    patterns: dict[str, PatternContent]
    problems: dict[str, Problem]
    quizzes: list[QuizQuestion] = Field(default_factory=list)
    techniques: dict[str, Technique] = Field(default_factory=dict)

    def problem(self, slug: str) -> Problem:
        return self.problems[slug]
