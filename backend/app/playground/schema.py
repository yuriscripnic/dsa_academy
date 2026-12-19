"""Pydantic models for authored playground content."""

from typing import Any, Literal

from pydantic import BaseModel, Field

from app.content.schema import Difficulty, Hint, ParameterSpec, TestCase

PlaygroundVisualization = (
    Literal[
        "graph",
        "tree",
        "heap",
        "list",
        "stack",
        "queue",
        "dp_table",
        "backtracking",
    ]
    | None
)


class PlaygroundScenario(BaseModel):
    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    description: str = Field(min_length=1)
    args: list[Any]


class PlaygroundComparisonApproach(BaseModel):
    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    time_complexity: str = Field(min_length=1)
    space_complexity: str = Field(min_length=1)
    code: str = ""


class PlaygroundProjectMeta(BaseModel):
    slug: str = Field(min_length=1)
    title: str = Field(min_length=1)
    domain: str = Field(min_length=1)
    short_description: str = Field(min_length=1)
    difficulty: Difficulty
    estimated_minutes: int = Field(gt=0)
    objectives: list[str]
    related_patterns: list[str] = Field(default_factory=list)
    algorithms: list[str] = Field(default_factory=list)
    prerequisites: list[str] = Field(default_factory=list)
    order: int = Field(ge=1)
    stages: list[str] = Field(min_length=1)


class PlaygroundStageMeta(BaseModel):
    slug: str = Field(min_length=1)
    title: str = Field(min_length=1)
    order: int = Field(ge=1)
    objective: str = Field(min_length=1)
    constraints: list[str] = Field(default_factory=list)
    exploration_questions: list[str] = Field(default_factory=list)
    completion_criteria: list[str] = Field(default_factory=list)
    function_name: str = Field(min_length=1)
    parameters: list[ParameterSpec]
    return_type: str = Field(min_length=1)
    time_complexity: str = Field(min_length=1)
    space_complexity: str = Field(min_length=1)
    visualization: PlaygroundVisualization = None
    comparison: list[PlaygroundComparisonApproach] = Field(default_factory=list)


class PlaygroundStage(BaseModel):
    project_slug: str = Field(min_length=1)
    meta: PlaygroundStageMeta
    statement: str
    hints: list[Hint]
    tests: list[TestCase]
    scenarios: list[PlaygroundScenario] = Field(default_factory=list)
    starter_code: str
    reference_code: str


class PlaygroundProject(BaseModel):
    meta: PlaygroundProjectMeta
    overview: str
    stages: list[PlaygroundStage]


class PlaygroundBundle(BaseModel):
    projects: dict[str, PlaygroundProject]
