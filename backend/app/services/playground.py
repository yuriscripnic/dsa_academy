"""Playground catalog, progress, and hint service."""

from __future__ import annotations

import json
import statistics
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any, Literal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.core.mastery import attributed_hint_level
from app.db.models import (
    PlaygroundAttempt,
    PlaygroundHintReveal,
    PlaygroundStageProgress,
)
from app.playground.loader import PlaygroundRegistry
from app.playground.schema import (
    PlaygroundComparisonApproach,
    PlaygroundProject,
    PlaygroundStage,
)
from app.services.grading import stage_case_specs
from app.services.playground_traces import (
    MAX_TRACE_EVENT_LIMIT,
    TraceEvent,
    TraceResult,
    TraceRunner,
    json_safe,
    visited_count,
)
from app.services.runner import RunResult, SubprocessRunner

MAX_TRACE_ARGS_CHARS = 16 * 1024
MAX_GRAPH_NODES = 64
MAX_TREE_NODES = 64
MAX_LIST_ITEMS = 64
MAX_COMPARE_RUNS = 10
COMPARISON_NOTE = (
    "Measured times are end-to-end subprocess times on this dataset; "
    "treat them as observations, not proof. Theoretical complexity is "
    "separate. No approach is universally faster."
)


@dataclass
class StageProgressView:
    completed: bool
    completed_at: datetime | None
    independent_completed: bool
    max_hint_level: int
    reference_revealed: bool


@dataclass
class GraphView:
    nodes: list[str]
    edges: list[list[str]]
    weights: dict[str, dict[str, int]] = field(default_factory=dict)


@dataclass
class TreeView:
    nodes: list[list[str]]
    edges: list[list[str]]


@dataclass
class ListViewItem:
    id: str
    label: str


@dataclass
class ListView:
    items: list[ListViewItem]


@dataclass
class VisualizationView:
    type: str
    graph: GraphView | None = None
    tree: TreeView | None = None
    items: list[ListViewItem] | None = None


@dataclass
class RunOutcome:
    result: RunResult
    progress: StageProgressView


@dataclass
class TraceOutcome:
    result: TraceResult
    visualization: VisualizationView | None
    event_limit: int
    progress: StageProgressView


@dataclass
class ApproachComparison:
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
    result: Any
    truncated: bool


@dataclass
class ComparisonOutcome:
    dataset_id: str
    dataset_title: str
    dataset_args: list[Any]
    approaches: list[ApproachComparison]
    note: str


@dataclass
class ProjectProgressView:
    slug: str
    title: str
    stages_total: int
    stages_completed: int
    started: bool
    completed: bool


@dataclass
class ProgressSummaryView:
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
    projects: list[ProjectProgressView]


@dataclass
class ProjectSummaryView:
    project: PlaygroundProject
    stages_completed: int
    started: bool
    completed: bool
    resume_stage_slug: str | None


class PlaygroundHintOrderError(Exception):
    """Raised when a playground hint is requested out of order."""


class PlaygroundInputError(ValueError):
    """Raised when playground run or trace input is invalid."""


class ScenarioNotFoundError(Exception):
    """Raised when a playground scenario id is not found."""


class ApproachNotFoundError(Exception):
    """Raised when a playground comparison approach id is not found."""


def hint_text(stage: PlaygroundStage, level: int) -> str:
    if level == 5:
        return stage.reference_code
    return next(hint.text for hint in stage.hints if hint.level == level)


def resolve_trace_args(
    stage: PlaygroundStage,
    scenario_id: str | None,
    args: list[Any] | None,
) -> list[Any]:
    if scenario_id is not None and args is not None:
        raise PlaygroundInputError("provide either scenario_id or args")
    if scenario_id is not None:
        for scenario in stage.scenarios:
            if scenario.id == scenario_id:
                return list(scenario.args)
        raise ScenarioNotFoundError(scenario_id)
    if args is not None:
        if not isinstance(args, list):
            raise PlaygroundInputError("args must be a list")
        if len(args) != len(stage.meta.parameters):
            raise PlaygroundInputError(
                f"args must have {len(stage.meta.parameters)} item(s)"
            )
        try:
            encoded = json.dumps(args, separators=(",", ":"))
        except (TypeError, ValueError) as exc:
            raise PlaygroundInputError("args must be JSON-serializable") from exc
        if len(encoded) > MAX_TRACE_ARGS_CHARS:
            raise PlaygroundInputError("custom args exceed 16 KiB")
        return args
    return next(case.args for case in stage.tests if case.visible)


def graph_visualization(
    stage: PlaygroundStage, args: Sequence[Any]
) -> VisualizationView | None:
    if stage.meta.visualization != "graph":
        return None
    if not args:
        raise PlaygroundInputError("graph input is missing")

    nodes: set[str] = set()
    edges: set[tuple[str, str]] = set()
    pair_weights: dict[tuple[str, str], int] = {}
    weighted_directions: set[tuple[str, str]] = set()

    def add_edge(
        left: object,
        right: object,
        weight: int | None = None,
        *,
        undirected_weight: bool = False,
    ) -> None:
        left_id, right_id = str(left), str(right)
        nodes.add(left_id)
        nodes.add(right_id)
        edge = (left_id, right_id) if left_id <= right_id else (right_id, left_id)
        edges.add(edge)
        if weight is not None:
            pair_weights[edge] = min(pair_weights.get(edge, weight), weight)
            weighted_directions.add((left_id, right_id))
            if undirected_weight:
                weighted_directions.add((right_id, left_id))

    raw = args[0]
    if isinstance(raw, dict):
        for node, neighbors in raw.items():
            node_id = str(node)
            nodes.add(node_id)
            if isinstance(neighbors, dict):
                for neighbor, weight in neighbors.items():
                    if not isinstance(weight, int) or isinstance(weight, bool):
                        raise PlaygroundInputError(
                            "edge weights must be integers"
                        )
                    add_edge(node_id, neighbor, weight)
            elif isinstance(neighbors, (list, tuple, set)):
                for neighbor in neighbors:
                    add_edge(node_id, neighbor)
            else:
                raise PlaygroundInputError(
                    "graph adjacency values must be lists of neighbors"
                )
    elif isinstance(raw, (list, tuple)):
        for edge in raw:
            if not isinstance(edge, (list, tuple)) or len(edge) not in (2, 3):
                raise PlaygroundInputError("graph edges must be [a, b] pairs")
            edge_weight: int | None = None
            if len(edge) == 3:
                if not isinstance(edge[2], int) or isinstance(edge[2], bool):
                    raise PlaygroundInputError("edge weights must be integers")
                edge_weight = edge[2]
            add_edge(edge[0], edge[1], edge_weight, undirected_weight=True)
    else:
        raise PlaygroundInputError(
            "graph input must be an adjacency map or edge list"
        )

    if len(nodes) > MAX_GRAPH_NODES:
        raise PlaygroundInputError("graph input exceeds 64 nodes")
    weights: dict[str, dict[str, int]] = {}
    for source, target in sorted(weighted_directions):
        pair = (source, target) if source <= target else (target, source)
        weights.setdefault(source, {})[target] = pair_weights[pair]
    return VisualizationView(
        type="graph",
        graph=GraphView(
            nodes=sorted(nodes),
            edges=[list(edge) for edge in sorted(edges)],
            weights=weights,
        ),
    )


def _tree_scalar(value: object) -> str | None:
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (str, int, float)):
        return str(value)
    return None


def _parse_tree_nodes(raw: object) -> list[list[str]] | None:
    if not isinstance(raw, list):
        return None
    nodes: list[list[str]] = []
    for entry in raw:
        if not isinstance(entry, (list, tuple)) or not 1 <= len(entry) <= 2:
            return None
        node_id = _tree_scalar(entry[0])
        if node_id is None:
            return None
        if len(entry) == 2 and entry[1] is not None:
            label = _tree_scalar(entry[1])
            if label is None:
                return None
        else:
            label = node_id if len(entry) == 1 else ""
        nodes.append([node_id, label])
    return nodes


def _parse_tree_edges(raw: object) -> list[list[str]] | None:
    if not isinstance(raw, list):
        return None
    edges: list[list[str]] = []
    for entry in raw:
        if not isinstance(entry, (list, tuple)) or not 2 <= len(entry) <= 3:
            return None
        parent = _tree_scalar(entry[0])
        child = _tree_scalar(entry[1])
        if parent is None or child is None:
            return None
        if len(entry) == 3 and entry[2] is not None:
            label = _tree_scalar(entry[2])
            if label is None:
                return None
        else:
            label = ""
        edges.append([parent, child, label])
    return edges


def tree_visualization(
    events: Sequence[TraceEvent],
) -> VisualizationView | None:
    for event in reversed(events):
        state = event.state
        if not isinstance(state, dict):
            continue
        if "tree_nodes" not in state or "tree_edges" not in state:
            continue
        nodes = _parse_tree_nodes(state["tree_nodes"])
        if nodes is None:
            continue
        edges = _parse_tree_edges(state["tree_edges"])
        if edges is None:
            continue
        if len(nodes) > MAX_TREE_NODES:
            return None
        return VisualizationView(
            type="tree",
            tree=TreeView(nodes=nodes, edges=edges),
        )
    return None


def list_visualization(
    stage: PlaygroundStage, args: Sequence[Any]
) -> VisualizationView | None:
    if stage.meta.visualization != "list":
        return None
    if not args:
        raise PlaygroundInputError("list input is missing")
    raw = args[0]
    if not isinstance(raw, dict):
        raise PlaygroundInputError("list input must be a docs mapping")
    if len(raw) > MAX_LIST_ITEMS:
        raise PlaygroundInputError("list input exceeds 64 items")
    items: list[ListViewItem] = []
    for doc_id, text in raw.items():
        if not isinstance(text, str):
            raise PlaygroundInputError("list item text must be a string")
        items.append(ListViewItem(id=str(doc_id), label=text[:24]))
    view = ListView(items=items)
    return VisualizationView(type="list", items=view.items)


def _aware(value: datetime) -> datetime:
    return value if value.tzinfo is not None else value.replace(tzinfo=UTC)


class PlaygroundService:
    def __init__(
        self,
        session: AsyncSession,
        playground: PlaygroundRegistry,
        settings: Settings,
    ) -> None:
        self.session = session
        self.playground = playground
        self.settings = settings

    @staticmethod
    def _empty_view() -> StageProgressView:
        return StageProgressView(
            completed=False,
            completed_at=None,
            independent_completed=False,
            max_hint_level=0,
            reference_revealed=False,
        )

    @staticmethod
    def _view(row: PlaygroundStageProgress) -> StageProgressView:
        return StageProgressView(
            completed=row.completed_at is not None,
            completed_at=(
                _aware(row.completed_at) if row.completed_at is not None else None
            ),
            independent_completed=bool(row.independent_completed),
            max_hint_level=row.max_hint_level,
            reference_revealed=row.max_hint_level >= 5,
        )

    async def _get_or_create(
        self, project_slug: str, stage_slug: str
    ) -> PlaygroundStageProgress:
        row = (
            await self.session.execute(
                select(PlaygroundStageProgress).where(
                    PlaygroundStageProgress.project_slug == project_slug,
                    PlaygroundStageProgress.stage_slug == stage_slug,
                )
            )
        ).scalar_one_or_none()
        if row is None:
            row = PlaygroundStageProgress(
                project_slug=project_slug,
                stage_slug=stage_slug,
                max_hint_level=0,
                independent_completed=False,
                updated_at=datetime.now(UTC),
            )
            self.session.add(row)
            await self.session.flush()
        return row

    async def _project_rows(
        self, project_slug: str
    ) -> list[PlaygroundStageProgress]:
        return list(
            (
                await self.session.execute(
                    select(PlaygroundStageProgress).where(
                        PlaygroundStageProgress.project_slug == project_slug
                    )
                )
            )
            .scalars()
            .all()
        )

    async def _summary(self, project: PlaygroundProject) -> ProjectSummaryView:
        rows = {
            row.stage_slug: row for row in await self._project_rows(project.meta.slug)
        }
        completed_slugs = {
            stage.meta.slug
            for stage in project.stages
            if (row := rows.get(stage.meta.slug)) is not None
            and row.completed_at is not None
        }
        resume_stage_slug = next(
            (
                stage.meta.slug
                for stage in project.stages
                if stage.meta.slug not in completed_slugs
            ),
            None,
        )
        stages_completed = len(completed_slugs)
        return ProjectSummaryView(
            project=project,
            stages_completed=stages_completed,
            started=bool(rows),
            completed=stages_completed == len(project.stages),
            resume_stage_slug=resume_stage_slug,
        )

    async def projects(self) -> list[ProjectSummaryView]:
        return [await self._summary(project) for project in self.playground.projects()]

    async def _count(self, query: Any) -> int:
        return int((await self.session.execute(query)).scalar_one())

    async def progress_summary(self) -> ProgressSummaryView:
        summaries = await self.projects()
        projects = [
            ProjectProgressView(
                slug=summary.project.meta.slug,
                title=summary.project.meta.title,
                stages_total=len(summary.project.stages),
                stages_completed=summary.stages_completed,
                started=summary.started,
                completed=summary.completed,
            )
            for summary in summaries
        ]
        stages_completed = await self._count(
            select(func.count())
            .select_from(PlaygroundStageProgress)
            .where(PlaygroundStageProgress.completed_at.is_not(None))
        )
        independent_completions = await self._count(
            select(func.count())
            .select_from(PlaygroundStageProgress)
            .where(PlaygroundStageProgress.independent_completed.is_(True))
        )
        reference_views = await self._count(
            select(func.count())
            .select_from(PlaygroundStageProgress)
            .where(PlaygroundStageProgress.max_hint_level >= 5)
        )
        total_attempts = await self._count(
            select(func.count()).select_from(PlaygroundAttempt)
        )
        experiments_executed = await self._count(
            select(func.count())
            .select_from(PlaygroundAttempt)
            .where(PlaygroundAttempt.kind.in_(("run", "trace")))
        )
        comparisons_performed = await self._count(
            select(func.count())
            .select_from(PlaygroundAttempt)
            .where(PlaygroundAttempt.kind == "compare")
        )
        hints_used = await self._count(
            select(func.count()).select_from(PlaygroundHintReveal)
        )
        return ProgressSummaryView(
            projects_started=sum(1 for project in projects if project.started),
            projects_completed=sum(
                1 for project in projects if project.completed
            ),
            stages_completed=stages_completed,
            stages_total=sum(project.stages_total for project in projects),
            independent_completions=independent_completions,
            experiments_executed=experiments_executed,
            comparisons_performed=comparisons_performed,
            hints_used=hints_used,
            reference_views=reference_views,
            total_attempts=total_attempts,
            projects=projects,
        )

    async def project_summary(self, project_slug: str) -> ProjectSummaryView:
        return await self._summary(self.playground.project(project_slug))

    async def stage_progress(
        self, project_slug: str, stage_slug: str
    ) -> StageProgressView:
        self.playground.stage(project_slug, stage_slug)
        row = (
            await self.session.execute(
                select(PlaygroundStageProgress).where(
                    PlaygroundStageProgress.project_slug == project_slug,
                    PlaygroundStageProgress.stage_slug == stage_slug,
                )
            )
        ).scalar_one_or_none()
        if row is None:
            return self._empty_view()
        return self._view(row)

    async def stage_progress_map(
        self, project: PlaygroundProject
    ) -> dict[str, StageProgressView]:
        by_stage = {
            row.stage_slug: self._view(row)
            for row in await self._project_rows(project.meta.slug)
        }
        return {
            stage.meta.slug: by_stage.get(stage.meta.slug, self._empty_view())
            for stage in project.stages
        }

    async def stage_last_code(
        self, project_slug: str, stage_slug: str
    ) -> str | None:
        self.playground.stage(project_slug, stage_slug)
        return (
            await self.session.execute(
                select(PlaygroundStageProgress.last_code).where(
                    PlaygroundStageProgress.project_slug == project_slug,
                    PlaygroundStageProgress.stage_slug == stage_slug,
                )
            )
        ).scalar_one_or_none()

    async def reveal_hint(
        self, project_slug: str, stage_slug: str, level: int
    ) -> str:
        stage = self.playground.stage(project_slug, stage_slug)
        if level < 1 or level > 5:
            raise ValueError("hint level must be between 1 and 5")
        progress = await self._get_or_create(project_slug, stage_slug)
        if level <= progress.max_hint_level:
            return hint_text(stage, level)
        if level != progress.max_hint_level + 1:
            raise PlaygroundHintOrderError(
                f"hint {level} cannot be revealed before hint "
                f"{progress.max_hint_level + 1}"
            )
        now = datetime.now(UTC)
        self.session.add(
            PlaygroundHintReveal(
                project_slug=project_slug,
                stage_slug=stage_slug,
                level=level,
                created_at=now,
            )
        )
        progress.max_hint_level = level
        progress.updated_at = now
        await self.session.commit()
        return hint_text(stage, level)

    async def record_run_result(
        self,
        project_slug: str,
        stage_slug: str,
        code: str,
        mode: str,
        result: RunResult,
    ) -> StageProgressView:
        self.playground.stage(project_slug, stage_slug)
        progress = await self._get_or_create(project_slug, stage_slug)
        now = datetime.now(UTC)
        self.session.add(
            PlaygroundAttempt(
                project_slug=project_slug,
                stage_slug=stage_slug,
                kind=mode,
                status=result.status,
                passed=sum(1 for case in result.cases if case.passed),
                total=len(result.cases),
                hint_level=progress.max_hint_level,
                duration_ms=result.duration_ms,
                trace_events=0,
                created_at=now,
            )
        )
        progress.last_code = code
        progress.last_attempt_at = now
        progress.updated_at = now

        if mode == "submit" and result.status == "passed":
            hint_rows = [
                (_aware(created_at), level)
                for created_at, level in (
                    await self.session.execute(
                        select(
                            PlaygroundHintReveal.created_at,
                            PlaygroundHintReveal.level,
                        )
                        .where(
                            PlaygroundHintReveal.project_slug == project_slug,
                            PlaygroundHintReveal.stage_slug == stage_slug,
                        )
                        .order_by(PlaygroundHintReveal.created_at)
                    )
                ).all()
            ]
            last_pass = progress.last_pass_at
            attributed = attributed_hint_level(
                hint_rows, _aware(last_pass) if last_pass is not None else None
            )
            progress.completed_at = progress.completed_at or now
            if attributed == 0:
                progress.independent_completed = True
            progress.last_pass_at = now

        await self.session.commit()
        return self._view(progress)

    async def run_stage(
        self,
        project_slug: str,
        stage_slug: str,
        code: str,
        mode: str,
    ) -> RunOutcome:
        stage = self.playground.stage(project_slug, stage_slug)
        result = await SubprocessRunner().run(
            code,
            stage_case_specs(stage, visible_only=(mode == "run")),
            timeout_s=self.settings.runner_timeout_s,
        )
        progress = await self.record_run_result(
            project_slug, stage_slug, code, mode, result
        )
        return RunOutcome(result=result, progress=progress)

    async def record_trace_result(
        self,
        project_slug: str,
        stage_slug: str,
        code: str,
        result: TraceResult,
    ) -> StageProgressView:
        self.playground.stage(project_slug, stage_slug)
        progress = await self._get_or_create(project_slug, stage_slug)
        now = datetime.now(UTC)
        self.session.add(
            PlaygroundAttempt(
                project_slug=project_slug,
                stage_slug=stage_slug,
                kind="trace",
                status=result.status,
                passed=0,
                total=0,
                hint_level=progress.max_hint_level,
                duration_ms=result.duration_ms,
                trace_events=len(result.events),
                created_at=now,
            )
        )
        progress.last_code = code
        progress.last_attempt_at = now
        progress.updated_at = now
        await self.session.commit()
        return self._view(progress)

    async def trace_stage(
        self,
        project_slug: str,
        stage_slug: str,
        code: str,
        *,
        scenario_id: str | None = None,
        args: list[Any] | None = None,
        event_limit: int | None = None,
    ) -> TraceOutcome:
        stage = self.playground.stage(project_slug, stage_slug)
        resolved_args = resolve_trace_args(stage, scenario_id, args)
        limit = (
            self.settings.playground_trace_limit
            if event_limit is None
            else event_limit
        )
        if limit < 1 or limit > MAX_TRACE_EVENT_LIMIT:
            raise PlaygroundInputError(
                f"event_limit must be between 1 and {MAX_TRACE_EVENT_LIMIT}"
            )
        visualization = (
            list_visualization(stage, resolved_args)
            if stage.meta.visualization == "list"
            else graph_visualization(stage, resolved_args)
        )
        result = await TraceRunner().trace(
            code,
            stage.meta.function_name,
            resolved_args,
            event_limit=limit,
            timeout_s=self.settings.runner_timeout_s,
        )
        if stage.meta.visualization in ("tree", "backtracking"):
            visualization = tree_visualization(result.events)
        progress = await self.record_trace_result(
            project_slug, stage_slug, code, result
        )
        return TraceOutcome(
            result=result,
            visualization=visualization,
            event_limit=limit,
            progress=progress,
        )

    async def compare_stage(
        self,
        project_slug: str,
        stage_slug: str,
        approach_a: str,
        approach_b: str,
        dataset_id: str,
        runs: int = 5,
    ) -> ComparisonOutcome:
        stage = self.playground.stage(project_slug, stage_slug)
        if approach_a == approach_b:
            raise PlaygroundInputError("choose two different approaches")
        if runs < 1 or runs > MAX_COMPARE_RUNS:
            raise PlaygroundInputError(
                f"runs must be between 1 and {MAX_COMPARE_RUNS}"
            )
        approaches_by_id = {
            approach.id: approach for approach in stage.meta.comparison
        }
        selected: list[PlaygroundComparisonApproach] = []
        for approach_id in (approach_a, approach_b):
            approach = approaches_by_id.get(approach_id)
            if approach is None:
                raise ApproachNotFoundError(approach_id)
            selected.append(approach)
        scenario = next(
            (item for item in stage.scenarios if item.id == dataset_id), None
        )
        if scenario is None:
            raise ScenarioNotFoundError(dataset_id)
        dataset_args = list(scenario.args)

        hint_value = (
            await self.session.execute(
                select(PlaygroundStageProgress.max_hint_level).where(
                    PlaygroundStageProgress.project_slug == project_slug,
                    PlaygroundStageProgress.stage_slug == stage_slug,
                )
            )
        ).scalar_one_or_none()
        hint_level = int(hint_value) if hint_value is not None else 0

        runner = TraceRunner()
        now = datetime.now(UTC)
        comparisons: list[ApproachComparison] = []
        for approach in selected:
            await runner.trace(
                approach.code,
                stage.meta.function_name,
                dataset_args,
                event_limit=MAX_TRACE_EVENT_LIMIT,
                timeout_s=self.settings.runner_timeout_s,
            )
            measured: list[TraceResult] = []
            for _ in range(runs):
                measured.append(
                    await runner.trace(
                        approach.code,
                        stage.meta.function_name,
                        dataset_args,
                        event_limit=MAX_TRACE_EVENT_LIMIT,
                        timeout_s=self.settings.runner_timeout_s,
                    )
                )
            statuses = [result.status for result in measured]
            status: Literal["ok", "error", "timeout"]
            if all(item == "ok" for item in statuses):
                status = "ok"
            elif "timeout" in statuses:
                status = "timeout"
            else:
                status = "error"
            median_events = int(
                statistics.median(
                    [len(result.events) for result in measured]
                )
            )
            median_ms = float(
                statistics.median(
                    [result.duration_ms for result in measured]
                )
            )
            median_visited = int(
                statistics.median(
                    [visited_count(result.events) for result in measured]
                )
            )
            memory_values = [
                result.memory_kb
                for result in measured
                if result.memory_kb is not None
            ]
            median_memory_kb = (
                float(statistics.median(memory_values))
                if memory_values
                else 0.0
            )
            last = measured[-1]
            comparisons.append(
                ApproachComparison(
                    id=approach.id,
                    title=approach.title,
                    time_complexity=approach.time_complexity,
                    space_complexity=approach.space_complexity,
                    status=status,
                    runs=runs,
                    median_ms=median_ms,
                    median_events=median_events,
                    median_visited=median_visited,
                    median_memory_kb=median_memory_kb,
                    result=json_safe(last.result),
                    truncated=any(result.truncated for result in measured),
                )
            )
            self.session.add(
                PlaygroundAttempt(
                    project_slug=project_slug,
                    stage_slug=stage_slug,
                    kind="compare",
                    status=status,
                    passed=0,
                    total=0,
                    hint_level=hint_level,
                    duration_ms=int(median_ms),
                    trace_events=median_events,
                    created_at=now,
                )
            )
        await self.session.commit()
        return ComparisonOutcome(
            dataset_id=scenario.id,
            dataset_title=scenario.title,
            dataset_args=dataset_args,
            approaches=comparisons,
            note=COMPARISON_NOTE,
        )
