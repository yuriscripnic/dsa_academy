"""Load and validate authored content from the repository's content tree."""

import json
import keyword
from pathlib import Path
from typing import Any

import yaml
from pydantic import ValidationError

from app.content.schema import (
    ContentBundle,
    Hint,
    PatternContent,
    Problem,
    ProblemMeta,
    QuizQuestion,
    Technique,
    TestCase,
)


class ContentError(Exception):
    """Raised when a content file is missing or invalid."""


def _load_yaml(path: Path) -> dict[str, Any]:
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as exc:
        raise ContentError(f"{path}: cannot read file ({exc})") from exc
    try:
        raw = yaml.safe_load(text)
    except yaml.YAMLError as exc:
        raise ContentError(f"{path}: invalid YAML ({exc})") from exc
    if not isinstance(raw, dict):
        raise ContentError(f"{path}: expected a mapping at the top level")
    return raw


def _load_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except OSError as exc:
        raise ContentError(f"{path}: cannot read file ({exc})") from exc


def _ensure_json(value: Any, where: Path, slug: str) -> None:
    try:
        json.dumps(value)
    except (TypeError, ValueError) as exc:
        raise ContentError(
            f"{where}: case values must be JSON-serializable ({exc}) "
            f"(problem {slug})"
        ) from exc


def _validate_problem(
    meta: ProblemMeta,
    hints: list[Hint],
    tests: list[TestCase],
    pattern_slugs: set[str],
    directory_slug: str,
    where: Path,
) -> None:
    if meta.slug != directory_slug:
        raise ContentError(
            f"{where}: slug '{meta.slug}' does not match directory '{directory_slug}'"
        )
    if meta.pattern not in pattern_slugs:
        raise ContentError(f"{where}: unknown pattern '{meta.pattern}' (problem {meta.slug})")
    if not meta.function_name.isidentifier() or keyword.iskeyword(meta.function_name):
        raise ContentError(
            f"{where}: function_name '{meta.function_name}' is not a valid Python "
            f"identifier (problem {meta.slug})"
        )

    if sorted(hint.level for hint in hints) != [1, 2, 3, 4]:
        raise ContentError(
            f"{where}: hint levels must be exactly 1,2,3,4 (problem {meta.slug})"
        )

    visible = sum(1 for case in tests if case.visible)
    hidden = len(tests) - visible
    if visible < 2:
        raise ContentError(f"{where}: at least 2 visible cases are required (problem {meta.slug})")
    if hidden < 4:
        raise ContentError(f"{where}: at least 4 hidden cases are required (problem {meta.slug})")

    arity = len(meta.parameters)
    for case in tests:
        if len(case.args) != arity:
            raise ContentError(
                f"{where}: arity mismatch: expected {arity} args, case '{case.name}' "
                f"has {len(case.args)} (problem {meta.slug})"
            )
        for check in case.check_args_after:
            if check.arg_index >= arity:
                raise ContentError(
                    f"{where}: check_args_after arg_index {check.arg_index} is out of "
                    f"range (problem {meta.slug})"
                )
            _ensure_json(check.expected, where, meta.slug)
        _ensure_json(case.args, where, meta.slug)
        _ensure_json(case.expected, where, meta.slug)


def _load_techniques(content_dir: Path, pattern_slugs: set[str]) -> dict[str, Technique]:
    techniques_dir = content_dir / "techniques"
    if not techniques_dir.is_dir():
        raise ContentError(f"{techniques_dir}: techniques directory is missing")

    techniques: dict[str, Technique] = {}
    for path in sorted(techniques_dir.glob("*.yaml")):
        try:
            technique = Technique.model_validate(_load_yaml(path))
        except ValidationError as exc:
            raise ContentError(f"{path}: invalid technique ({exc})") from exc
        if technique.slug != path.stem:
            raise ContentError(
                f"{path}: slug '{technique.slug}' does not match filename '{path.stem}'"
            )
        if technique.slug in techniques:
            raise ContentError(f"{path}: duplicate technique slug '{technique.slug}'")
        for pattern_slug in technique.patterns:
            if pattern_slug not in pattern_slugs:
                raise ContentError(
                    f"{path}: unknown pattern '{pattern_slug}' (technique {technique.slug})"
                )
        if not technique.patterns and not technique.projects:
            raise ContentError(
                f"{path}: technique '{technique.slug}' needs at least one pattern or project"
            )
        try:
            compile(technique.example_code, f"<technique {technique.slug}>", "exec")
        except SyntaxError as exc:
            raise ContentError(
                f"{path}: example_code does not compile ({exc}) (technique {technique.slug})"
            ) from exc
        techniques[technique.slug] = technique
    return techniques


def load_content(content_dir: Path) -> ContentBundle:
    patterns_dir = content_dir / "patterns"
    problems_dir = content_dir / "problems"
    if not patterns_dir.is_dir():
        raise ContentError(f"{patterns_dir}: patterns directory is missing")
    if not problems_dir.is_dir():
        raise ContentError(f"{problems_dir}: problems directory is missing")

    patterns: dict[str, PatternContent] = {}
    for path in sorted(patterns_dir.glob("*.yaml")):
        try:
            pattern = PatternContent.model_validate(_load_yaml(path))
        except ValidationError as exc:
            raise ContentError(f"{path}: invalid pattern ({exc})") from exc
        if pattern.slug in patterns:
            raise ContentError(f"{path}: duplicate pattern slug '{pattern.slug}'")
        patterns[pattern.slug] = pattern

    problems: dict[str, Problem] = {}
    for problem_dir in sorted(problems_dir.glob("*/*")):
        if not problem_dir.is_dir():
            continue
        directory_slug = problem_dir.name
        try:
            meta = ProblemMeta.model_validate(_load_yaml(problem_dir / "meta.yaml"))
            hints_raw = _load_yaml(problem_dir / "hints.yaml").get("hints")
            tests_raw = _load_yaml(problem_dir / "tests.yaml").get("cases")
            if not isinstance(hints_raw, list) or not isinstance(tests_raw, list):
                raise ContentError(
                    f"{problem_dir}: hints.yaml and tests.yaml must contain lists "
                    f"(problem {directory_slug})"
                )
            hints = [Hint.model_validate(item) for item in hints_raw]
            tests = [TestCase.model_validate(item) for item in tests_raw]
        except ValidationError as exc:
            raise ContentError(
                f"{problem_dir}: invalid problem data ({exc}) (problem {directory_slug})"
            ) from exc

        statement = _load_text(problem_dir / "statement.md")
        reference_code = _load_text(problem_dir / "reference.py")
        starter_code = _load_text(problem_dir / "starter.py")

        _validate_problem(meta, hints, tests, set(patterns), directory_slug, problem_dir)
        if meta.slug in problems:
            raise ContentError(f"{problem_dir}: duplicate problem slug '{meta.slug}'")

        problems[meta.slug] = Problem(
            meta=meta,
            statement=statement,
            hints=sorted(hints, key=lambda hint: hint.level),
            tests=tests,
            reference_code=reference_code,
            starter_code=starter_code,
        )

    if not problems:
        raise ContentError(f"{problems_dir}: no problems found")

    quizzes: list[QuizQuestion] = []
    quizzes_dir = content_dir / "quizzes"
    if quizzes_dir.is_dir():
        seen_ids: set[str] = set()
        for path in sorted(quizzes_dir.glob("*.yaml")):
            pattern_slug = path.stem
            if pattern_slug not in patterns:
                raise ContentError(f"{path}: unknown pattern '{pattern_slug}'")
            raw_questions = _load_yaml(path).get("questions")
            if not isinstance(raw_questions, list):
                raise ContentError(f"{path}: questions must be a list")
            for item in raw_questions:
                if not isinstance(item, dict):
                    raise ContentError(f"{path}: each question must be a mapping")
                try:
                    quiz = QuizQuestion.model_validate(
                        {**item, "pattern": pattern_slug}
                    )
                except ValidationError as exc:
                    raise ContentError(
                        f"{path}: invalid quiz question ({exc})"
                    ) from exc
                kinds = sorted(option.kind for option in quiz.options)
                if kinds != ["brute", "interview", "wrong"]:
                    raise ContentError(
                        f"{path}: question '{quiz.id}' needs exactly one wrong, "
                        "one brute, and one interview option"
                    )
                if quiz.id in seen_ids:
                    raise ContentError(f"{path}: duplicate quiz id '{quiz.id}'")
                seen_ids.add(quiz.id)
                quizzes.append(quiz)

    techniques = _load_techniques(content_dir, set(patterns))

    return ContentBundle(
        patterns=patterns,
        problems=problems,
        quizzes=quizzes,
        techniques=techniques,
    )


def validate_technique_projects(
    bundle: ContentBundle, project_slugs: set[str]
) -> None:
    for technique in bundle.techniques.values():
        for project in technique.projects:
            if project not in project_slugs:
                raise ContentError(
                    f"technique {technique.slug}: unknown project '{project}'"
                )


_DIFFICULTY_RANK = {"beginner": 0, "intermediate": 1, "advanced": 2}


class ContentRegistry:
    """Read-only access to validated patterns and problems."""

    def __init__(self, bundle: ContentBundle) -> None:
        self._bundle = bundle

    @property
    def bundle(self) -> ContentBundle:
        return self._bundle

    def problem(self, slug: str) -> Problem:
        return self._bundle.problems[slug]

    def pattern(self, slug: str) -> PatternContent:
        return self._bundle.patterns[slug]

    def patterns(self) -> list[PatternContent]:
        return sorted(self._bundle.patterns.values(), key=lambda item: item.order)

    def quizzes(self) -> list[QuizQuestion]:
        return list(self._bundle.quizzes)

    def techniques(self) -> list[Technique]:
        return sorted(self._bundle.techniques.values(), key=lambda item: item.order)

    def problems(self, pattern: str | None = None) -> list[Problem]:
        items = [
            problem
            for problem in self._bundle.problems.values()
            if pattern is None or problem.meta.pattern == pattern
        ]
        return sorted(
            items,
            key=lambda problem: (
                self.pattern(problem.meta.pattern).order,
                _DIFFICULTY_RANK.get(problem.meta.difficulty, 99),
                problem.meta.title,
            ),
        )
