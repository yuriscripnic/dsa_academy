"""Load and validate authored playground content."""

import json
import keyword
from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel, ValidationError

from app.content.schema import Hint, TestCase
from app.playground.schema import (
    PlaygroundBundle,
    PlaygroundProject,
    PlaygroundProjectMeta,
    PlaygroundScenario,
    PlaygroundStage,
    PlaygroundStageMeta,
)


class PlaygroundContentError(Exception):
    """Raised when playground content is missing or invalid."""


def _load_yaml(path: Path) -> dict[str, Any]:
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as exc:
        raise PlaygroundContentError(f"{path}: cannot read file ({exc})") from exc
    try:
        raw = yaml.safe_load(text)
    except yaml.YAMLError as exc:
        raise PlaygroundContentError(f"{path}: invalid YAML ({exc})") from exc
    if not isinstance(raw, dict):
        raise PlaygroundContentError(f"{path}: expected a mapping at the top level")
    return raw


def _load_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except OSError as exc:
        raise PlaygroundContentError(f"{path}: cannot read file ({exc})") from exc


def _ensure_json(value: Any, where: Path, detail: str) -> None:
    try:
        json.dumps(value)
    except (TypeError, ValueError) as exc:
        raise PlaygroundContentError(
            f"{where}: {detail} must be JSON-serializable ({exc})"
        ) from exc


def _load_list(path: Path, key: str) -> list[Any]:
    raw = _load_yaml(path).get(key)
    if not isinstance(raw, list):
        raise PlaygroundContentError(f"{path}: '{key}' must be a list")
    return raw


def _validate_models[T: BaseModel](
    model: type[T], items: list[Any], path: Path
) -> list[T]:
    try:
        return [model.model_validate(item) for item in items]
    except ValidationError as exc:
        raise PlaygroundContentError(f"{path}: invalid data ({exc})") from exc


def _load_stage(project_dir: Path, slug: str, position: int) -> PlaygroundStage:
    stage_dir = project_dir / "stages" / slug
    stage_yaml = stage_dir / "stage.yaml"
    try:
        meta = PlaygroundStageMeta.model_validate(_load_yaml(stage_yaml))
    except ValidationError as exc:
        raise PlaygroundContentError(
            f"{stage_yaml}: invalid stage metadata ({exc})"
        ) from exc

    hints_path = stage_dir / "hints.yaml"
    tests_path = stage_dir / "tests.yaml"
    scenarios_path = stage_dir / "scenarios.yaml"
    hints = _validate_models(Hint, _load_list(hints_path, "hints"), hints_path)
    tests = _validate_models(TestCase, _load_list(tests_path, "cases"), tests_path)
    if scenarios_path.exists():
        scenarios = _validate_models(
            PlaygroundScenario,
            _load_list(scenarios_path, "scenarios"),
            scenarios_path,
        )
    else:
        scenarios = []

    statement = _load_text(stage_dir / "statement.md")
    starter_code = _load_text(stage_dir / "starter.py")
    reference_code = _load_text(stage_dir / "reference.py")

    _validate_stage(
        meta=meta,
        hints=hints,
        tests=tests,
        scenarios=scenarios,
        slug=slug,
        position=position,
        statement=statement,
        starter_code=starter_code,
        reference_code=reference_code,
        stage_dir=stage_dir,
    )
    return PlaygroundStage(
        project_slug=project_dir.name,
        meta=meta,
        statement=statement,
        hints=sorted(hints, key=lambda hint: hint.level),
        tests=tests,
        scenarios=scenarios,
        starter_code=starter_code,
        reference_code=reference_code,
    )


def _validate_stage(
    *,
    meta: PlaygroundStageMeta,
    hints: list[Hint],
    tests: list[TestCase],
    scenarios: list[PlaygroundScenario],
    slug: str,
    position: int,
    statement: str,
    starter_code: str,
    reference_code: str,
    stage_dir: Path,
) -> None:
    where = stage_dir
    tests_path = stage_dir / "tests.yaml"
    scenarios_path = stage_dir / "scenarios.yaml"

    if meta.slug != slug:
        raise PlaygroundContentError(
            f"{where}: stage slug '{meta.slug}' does not match directory '{slug}'"
        )
    if meta.order != position:
        raise PlaygroundContentError(
            f"{where}: stage order {meta.order} does not match position {position}"
        )
    if not meta.function_name.isidentifier() or keyword.iskeyword(meta.function_name):
        raise PlaygroundContentError(
            f"{where}: function_name '{meta.function_name}' is not a valid Python "
            f"identifier (stage {slug})"
        )
    if sorted(hint.level for hint in hints) != [1, 2, 3, 4]:
        raise PlaygroundContentError(
            f"{where}: hint levels must be exactly 1,2,3,4 (stage {slug})"
        )

    visible = sum(1 for case in tests if case.visible)
    hidden = len(tests) - visible
    if visible < 2:
        raise PlaygroundContentError(
            f"{where}: at least 2 visible cases are required (stage {slug})"
        )
    if hidden < 2:
        raise PlaygroundContentError(
            f"{where}: at least 2 hidden cases are required (stage {slug})"
        )

    arity = len(meta.parameters)
    for case in tests:
        if len(case.args) != arity:
            raise PlaygroundContentError(
                f"{where}: arity mismatch: expected {arity} args, case '{case.name}' "
                f"has {len(case.args)} (stage {slug})"
            )
        for check in case.check_args_after:
            if check.arg_index >= arity:
                raise PlaygroundContentError(
                    f"{tests_path}: check_args_after arg_index {check.arg_index} is "
                    f"out of range (stage {slug})"
                )
            _ensure_json(check.expected, tests_path, "check_args_after expected")
        _ensure_json(case.args, tests_path, f"case '{case.name}' args")
        _ensure_json(case.expected, tests_path, f"case '{case.name}' expected")

    seen_ids: set[str] = set()
    for scenario in scenarios:
        if scenario.id in seen_ids:
            raise PlaygroundContentError(
                f"{scenarios_path}: duplicate scenario id '{scenario.id}' (stage {slug})"
            )
        seen_ids.add(scenario.id)
        if len(scenario.args) != arity:
            raise PlaygroundContentError(
                f"{scenarios_path}: arity mismatch for scenario '{scenario.id}': "
                f"expected {arity} args, got {len(scenario.args)} (stage {slug})"
            )
        _ensure_json(scenario.args, scenarios_path, f"scenario '{scenario.id}' args")
    if meta.visualization is not None and not scenarios:
        raise PlaygroundContentError(
            f"{where}: visualization '{meta.visualization}' requires scenarios"
        )

    for filename, value in (
        ("statement.md", statement),
        ("starter.py", starter_code),
        ("reference.py", reference_code),
    ):
        if not value.strip():
            raise PlaygroundContentError(
                f"{stage_dir / filename}: {filename} must not be empty (stage {slug})"
            )


def _load_project(project_dir: Path) -> PlaygroundProject:
    project_yaml = project_dir / "project.yaml"
    try:
        meta = PlaygroundProjectMeta.model_validate(_load_yaml(project_yaml))
    except ValidationError as exc:
        raise PlaygroundContentError(
            f"{project_yaml}: invalid project metadata ({exc})"
        ) from exc

    overview = _load_text(project_dir / "overview.md")
    if meta.slug != project_dir.name:
        raise PlaygroundContentError(
            f"{project_yaml}: slug '{meta.slug}' does not match directory "
            f"'{project_dir.name}'"
        )
    if not overview.strip():
        raise PlaygroundContentError(
            f"{project_dir / 'overview.md'}: overview must not be empty "
            f"(project {meta.slug})"
        )

    stages_dir = project_dir / "stages"
    if not stages_dir.is_dir():
        raise PlaygroundContentError(f"{stages_dir}: stages directory is missing")
    for slug in meta.stages:
        if not (stages_dir / slug).is_dir():
            raise PlaygroundContentError(
                f"{stages_dir}: stage '{slug}' has no directory (project {meta.slug})"
            )
    listed = set(meta.stages)
    for entry in sorted(stages_dir.iterdir()):
        if entry.is_dir() and entry.name not in listed:
            raise PlaygroundContentError(
                f"{entry}: stage directory '{entry.name}' is not listed in "
                f"project '{meta.slug}'"
            )

    stages = [
        _load_stage(project_dir, slug, position)
        for position, slug in enumerate(meta.stages, start=1)
    ]
    return PlaygroundProject(meta=meta, overview=overview, stages=stages)


def load_playground(root: Path) -> PlaygroundBundle:
    if not root.is_dir():
        raise PlaygroundContentError(f"{root}: playground directory is missing")

    projects: dict[str, PlaygroundProject] = {}
    for project_dir in sorted(root.iterdir()):
        if not project_dir.is_dir():
            continue
        project = _load_project(project_dir)
        projects[project.meta.slug] = project
    return PlaygroundBundle(projects=projects)


class PlaygroundRegistry:
    """Read-only access to validated playground projects and stages."""

    def __init__(self, bundle: PlaygroundBundle) -> None:
        self._bundle = bundle

    @property
    def bundle(self) -> PlaygroundBundle:
        return self._bundle

    def projects(self) -> list[PlaygroundProject]:
        return sorted(
            self._bundle.projects.values(),
            key=lambda project: (project.meta.order, project.meta.title),
        )

    def project(self, slug: str) -> PlaygroundProject:
        return self._bundle.projects[slug]

    def stage(self, project_slug: str, stage_slug: str) -> PlaygroundStage:
        project = self._bundle.projects[project_slug]
        for stage in project.stages:
            if stage.meta.slug == stage_slug:
                return stage
        raise KeyError(stage_slug)
