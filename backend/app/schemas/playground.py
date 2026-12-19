"""API schemas for the algorithm playground."""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.schemas.catalog import ExampleOut, HintOut, ParameterOut
from app.schemas.run import CaseOut, RunErrorOut, RunSummaryOut


class PlaygroundStageProgressOut(BaseModel):
    completed: bool
    completed_at: datetime | None
    independent_completed: bool
    max_hint_level: int
    reference_revealed: bool


class PlaygroundStageSummaryOut(BaseModel):
    slug: str
    title: str
    order: int
    progress: PlaygroundStageProgressOut


class PlaygroundProjectSummaryOut(BaseModel):
    slug: str
    title: str
    domain: str
    short_description: str
    difficulty: str
    estimated_minutes: int
    related_patterns: list[str]
    algorithms: list[str]
    stages_total: int
    stages_completed: int
    started: bool
    completed: bool
    resume_stage_slug: str | None


class PlaygroundProjectDetailOut(PlaygroundProjectSummaryOut):
    objectives: list[str]
    prerequisites: list[str]
    overview: str
    stages: list[PlaygroundStageSummaryOut]


class PlaygroundProgressProjectOut(BaseModel):
    slug: str
    title: str
    stages_total: int
    stages_completed: int
    started: bool
    completed: bool


class PlaygroundProgressOut(BaseModel):
    projects_started: int
    projects_completed: int
    stages_completed: int
    stages_total: int
    independent_completions: int
    experiments_executed: int
    comparisons_performed: int
    hints_used: int
    reference_views: int
    total_attempts: int
    projects: list[PlaygroundProgressProjectOut]


class PlaygroundScenarioOut(BaseModel):
    id: str
    title: str
    description: str
    args: list[Any]


class PlaygroundComparisonApproachOut(BaseModel):
    id: str
    title: str
    time_complexity: str
    space_complexity: str


class PlaygroundStageDetailOut(BaseModel):
    project_slug: str
    project_title: str
    slug: str
    title: str
    order: int
    objective: str
    statement: str
    constraints: list[str]
    exploration_questions: list[str]
    completion_criteria: list[str]
    function_name: str
    parameters: list[ParameterOut]
    return_type: str
    time_complexity: str
    space_complexity: str
    visualization: (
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
    starter_code: str
    examples: list[ExampleOut]
    hints: list[HintOut]
    reference_revealed: bool
    reference_code: str | None
    progress: PlaygroundStageProgressOut
    last_code: str | None
    scenarios: list[PlaygroundScenarioOut]
    comparison: list[PlaygroundComparisonApproachOut]
    prev_stage_slug: str | None
    next_stage_slug: str | None


class PlaygroundRunRequest(BaseModel):
    code: str
    mode: Literal["run", "submit"]


class PlaygroundRunResponse(BaseModel):
    status: str
    cases: list[CaseOut]
    summary: RunSummaryOut
    error: RunErrorOut | None = None
    progress: PlaygroundStageProgressOut


class PlaygroundTraceRequest(BaseModel):
    code: str
    scenario_id: str | None = None
    args: list[Any] | None = None
    event_limit: int | None = Field(default=None, ge=1, le=2000)


class TraceEventOut(BaseModel):
    step: int
    type: str
    ids: list[str]
    changes: dict[str, Any]
    state: dict[str, Any]
    explanation: str


class PlaygroundGraphOut(BaseModel):
    nodes: list[str]
    edges: list[list[str]]
    weights: dict[str, dict[str, int]] = Field(default_factory=dict)


class PlaygroundTreeOut(BaseModel):
    nodes: list[list[str]]
    edges: list[list[str]]


class PlaygroundListItemOut(BaseModel):
    id: str
    label: str


class PlaygroundVisualizationOut(BaseModel):
    type: str
    graph: PlaygroundGraphOut | None = None
    tree: PlaygroundTreeOut | None = None
    items: list[PlaygroundListItemOut] | None = None


class PlaygroundTraceResponse(BaseModel):
    status: Literal["ok", "error", "timeout"]
    result: Any = None
    error: RunErrorOut | None = None
    events: list[TraceEventOut]
    truncated: bool
    event_limit: int
    visualization: PlaygroundVisualizationOut | None = None
    progress: PlaygroundStageProgressOut


class PlaygroundTutorChatRequest(BaseModel):
    message: str
    code: str = ""
    scenario_id: str | None = None


class PlaygroundTutorMessageOut(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime


class PlaygroundTutorHistoryOut(BaseModel):
    messages: list[PlaygroundTutorMessageOut]


class PlaygroundCompareRequest(BaseModel):
    approach_a: str
    approach_b: str
    dataset_id: str
    runs: int = Field(default=5, ge=1, le=10)


class PlaygroundApproachResultOut(BaseModel):
    id: str
    title: str
    time_complexity: str
    space_complexity: str
    status: Literal["ok", "error", "timeout"]
    runs: int
    median_ms: float
    median_events: int
    median_visited: int
    median_memory_kb: float
    result: Any = None
    truncated: bool


class PlaygroundComparisonOut(BaseModel):
    dataset_id: str
    dataset_title: str
    dataset_args: list[Any]
    approaches: list[PlaygroundApproachResultOut]
    note: str
