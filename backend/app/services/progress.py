"""Progress, XP, mastery, streaks, and dashboard aggregation."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, tzinfo

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.content.registry import ContentRegistry
from app.content.schema import Problem
from app.core.mastery import attributed_hint_level, mastery_state
from app.core.streaks import active_dates, current_streak, longest_streak
from app.core.xp import level_info, xp_for_hint_level
from app.db.models import Attempt, HintReveal, Mistake, ProblemProgress, XpEvent
from app.services.runner import RunResult

MISTAKE_TYPES = (
    "pattern-recognition",
    "algorithm-choice",
    "implementation",
    "boundary",
    "complexity",
    "efficiency",
    "python-api",
    "explanation",
    "time-management",
)


class HintOrderError(Exception):
    """Raised when a hint is requested out of order."""


@dataclass
class ProgressView:
    problem_slug: str
    mastery_state: str
    best_solve_hint_level: int | None
    max_hint_level: int
    solve_count: int
    first_solved_at: datetime | None


@dataclass
class ProfileView:
    total_xp: int
    level: int
    xp_into_level: int
    xp_for_next: int
    current_streak: int
    longest_streak: int
    solved_count: int
    mastered_count: int


@dataclass
class SubmissionOutcome:
    attempt_id: int
    xp_awarded: int
    mastery_state: str
    mistake_type: str | None
    profile: ProfileView


@dataclass
class PatternSummary:
    slug: str
    title: str
    total_problems: int
    mastered: int
    solved_with_hints: int
    in_progress: int
    average_hint_level: float


@dataclass
class RecentAttemptView:
    id: int
    problem_slug: str
    problem_title: str
    mode: str
    status: str
    passed: int
    total: int
    created_at: datetime


@dataclass
class LastAttemptView:
    id: int
    mode: str
    status: str
    passed: int
    total: int
    created_at: datetime
    code: str


@dataclass
class DashboardView:
    profile: ProfileView
    patterns: list[PatternSummary]
    recent_attempts: list[RecentAttemptView]
    continue_problem: str | None
    weakest_pattern: str | None


def _aware(value: datetime) -> datetime:
    return value if value.tzinfo is not None else value.replace(tzinfo=UTC)


def classify_mistake(result: RunResult) -> str | None:
    if result.status == "timeout":
        return "efficiency"
    if result.status == "error":
        return "implementation"
    if result.status == "failed":
        if any(case.visible and not case.passed for case in result.cases):
            return "implementation"
        if any(not case.visible and not case.passed for case in result.cases):
            return "boundary"
    return None


class ProgressService:
    def __init__(
        self, session: AsyncSession, content: ContentRegistry, timezone: tzinfo
    ) -> None:
        self.session = session
        self.content = content
        self.timezone = timezone

    async def _get_or_create(self, slug: str) -> ProblemProgress:
        progress = await self.session.get(ProblemProgress, slug)
        if progress is None:
            progress = ProblemProgress(
                problem_slug=slug, max_hint_level=0, mastery_state="in_progress"
            )
            self.session.add(progress)
            await self.session.flush()
        return progress

    async def progress_for(self, slug: str) -> ProgressView:
        progress = await self.session.get(ProblemProgress, slug)
        if progress is None:
            return ProgressView(slug, "unseen", None, 0, 0, None)
        return ProgressView(
            problem_slug=slug,
            mastery_state=progress.mastery_state,
            best_solve_hint_level=progress.best_solve_hint_level,
            max_hint_level=progress.max_hint_level,
            solve_count=progress.solve_count,
            first_solved_at=progress.first_solved_at,
        )

    async def latest_attempt(self, slug: str) -> LastAttemptView | None:
        row = (
            await self.session.execute(
                select(Attempt)
                .where(Attempt.problem_slug == slug)
                .order_by(Attempt.created_at.desc(), Attempt.id.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if row is None:
            return None
        return LastAttemptView(
            id=row.id,
            mode=row.mode,
            status=row.status,
            passed=row.passed,
            total=row.total,
            created_at=_aware(row.created_at),
            code=row.code,
        )

    @staticmethod
    def _hint_text(problem: Problem, level: int) -> str:
        if level == 5:
            return problem.reference_code
        return next(hint.text for hint in problem.hints if hint.level == level)

    async def reveal_hint(self, slug: str, level: int) -> str:
        problem = self.content.problem(slug)
        if level < 1 or level > 5:
            raise ValueError("hint level must be between 1 and 5")
        progress = await self._get_or_create(slug)
        if level <= progress.max_hint_level:
            return self._hint_text(problem, level)
        if level != progress.max_hint_level + 1:
            raise HintOrderError(
                f"hint {level} cannot be revealed before hint {progress.max_hint_level + 1}"
            )
        now = datetime.now(UTC)
        self.session.add(HintReveal(problem_slug=slug, level=level, created_at=now))
        progress.max_hint_level = level
        progress.first_seen_at = progress.first_seen_at or now
        await self.session.commit()
        return self._hint_text(problem, level)

    async def record_submission(
        self, problem: Problem, code: str, mode: str, result: RunResult
    ) -> SubmissionOutcome:
        now = datetime.now(UTC)
        slug = problem.meta.slug
        progress = await self._get_or_create(slug)
        hint_rows = [
            (_aware(created_at), level)
            for created_at, level in (
                await self.session.execute(
                    select(HintReveal.created_at, HintReveal.level)
                    .where(HintReveal.problem_slug == slug)
                    .order_by(HintReveal.created_at)
                )
            ).all()
        ]
        last_pass = progress.last_pass_at
        attributed = attributed_hint_level(
            hint_rows, _aware(last_pass) if last_pass is not None else None
        )
        attempt = Attempt(
            problem_slug=slug,
            mode=mode,
            code=code,
            passed=sum(1 for case in result.cases if case.passed),
            total=len(result.cases),
            status=result.status,
            max_hint_level_at_submit=attributed,
            duration_ms=result.duration_ms,
            created_at=now,
        )
        self.session.add(attempt)
        await self.session.flush()

        progress.first_seen_at = progress.first_seen_at or now
        progress.last_attempt_at = now
        xp_awarded = 0

        if mode == "submit" and result.status == "passed":
            first_pass = progress.first_solved_at is None
            if first_pass:
                xp_awarded = xp_for_hint_level(attributed)
                if xp_awarded:
                    self.session.add(
                        XpEvent(
                            kind="solve",
                            problem_slug=slug,
                            amount=xp_awarded,
                            created_at=now,
                        )
                    )
            progress.first_solved_at = progress.first_solved_at or now
            progress.last_pass_at = now
            progress.solve_count = (progress.solve_count or 0) + 1
            if attributed == 0:
                progress.independent_solve_count = (
                    progress.independent_solve_count or 0
                ) + 1
            if progress.best_solve_hint_level is None:
                progress.best_solve_hint_level = attributed
            else:
                progress.best_solve_hint_level = min(
                    progress.best_solve_hint_level, attributed
                )
            progress.mastery_state = mastery_state(
                progress.best_solve_hint_level, True
            )

        mistake_type = classify_mistake(result)
        if mistake_type:
            self.session.add(
                Mistake(
                    problem_slug=slug,
                    attempt_id=attempt.id,
                    type=mistake_type,
                    source="auto",
                    created_at=now,
                )
            )

        await self.session.commit()
        profile = await self.profile()
        return SubmissionOutcome(
            attempt_id=attempt.id,
            xp_awarded=xp_awarded,
            mastery_state=progress.mastery_state,
            mistake_type=mistake_type,
            profile=profile,
        )

    async def profile(self) -> ProfileView:
        total_xp = int(
            (
                await self.session.execute(
                    select(func.coalesce(func.sum(XpEvent.amount), 0))
                )
            ).scalar_one()
        )
        info = level_info(total_xp)
        attempt_times = (
            await self.session.execute(select(Attempt.created_at))
        ).scalars().all()
        dates = active_dates(
            (_aware(moment) for moment in attempt_times), self.timezone
        )
        today = datetime.now(self.timezone).date()
        solved_count = int(
            (
                await self.session.execute(
                    select(func.count())
                    .select_from(ProblemProgress)
                    .where(ProblemProgress.first_solved_at.is_not(None))
                )
            ).scalar_one()
        )
        mastered_count = int(
            (
                await self.session.execute(
                    select(func.count())
                    .select_from(ProblemProgress)
                    .where(ProblemProgress.mastery_state == "mastered")
                )
            ).scalar_one()
        )
        return ProfileView(
            total_xp=total_xp,
            level=info.level,
            xp_into_level=info.xp_into_level,
            xp_for_next=info.xp_for_next,
            current_streak=current_streak(dates, today),
            longest_streak=longest_streak(dates),
            solved_count=solved_count,
            mastered_count=mastered_count,
        )

    def _problem_title(self, slug: str) -> str:
        try:
            return self.content.problem(slug).meta.title
        except KeyError:
            return slug

    async def pattern_summaries(self) -> list[PatternSummary]:
        rows = (await self.session.execute(select(ProblemProgress))).scalars().all()
        by_slug = {row.problem_slug: row for row in rows}
        summaries: list[PatternSummary] = []
        for pattern in self.content.patterns():
            problems = self.content.problems(pattern.slug)
            states = [by_slug.get(problem.meta.slug) for problem in problems]
            mastered = sum(
                1 for state in states if state and state.mastery_state == "mastered"
            )
            hinted = sum(
                1
                for state in states
                if state and state.mastery_state == "solved_with_hints"
            )
            in_progress = sum(
                1 for state in states if state and state.mastery_state == "in_progress"
            )
            levels = [state.max_hint_level for state in states if state]
            average = (sum(levels) / len(levels)) if levels else 0.0
            summaries.append(
                PatternSummary(
                    slug=pattern.slug,
                    title=pattern.title,
                    total_problems=len(problems),
                    mastered=mastered,
                    solved_with_hints=hinted,
                    in_progress=in_progress,
                    average_hint_level=round(average, 2),
                )
            )
        return summaries

    async def dashboard(self) -> DashboardView:
        profile = await self.profile()
        patterns = await self.pattern_summaries()
        recent_rows = (
            await self.session.execute(
                select(Attempt)
                .order_by(Attempt.created_at.desc(), Attempt.id.desc())
                .limit(10)
            )
        ).scalars().all()
        recent = [
            RecentAttemptView(
                id=attempt.id,
                problem_slug=attempt.problem_slug,
                problem_title=self._problem_title(attempt.problem_slug),
                mode=attempt.mode,
                status=attempt.status,
                passed=attempt.passed,
                total=attempt.total,
                created_at=_aware(attempt.created_at),
            )
            for attempt in recent_rows
        ]
        progress_rows = (
            await self.session.execute(select(ProblemProgress))
        ).scalars().all()
        states = {row.problem_slug: row.mastery_state for row in progress_rows}
        continue_problem = next(
            (
                problem.meta.slug
                for problem in self.content.problems()
                if states.get(problem.meta.slug) != "mastered"
            ),
            None,
        )
        if continue_problem is None and recent_rows:
            continue_problem = recent_rows[0].problem_slug
        weakest = None
        if patterns:
            weakest = min(
                patterns,
                key=lambda item: (
                    item.mastered / item.total_problems if item.total_problems else 0,
                    -item.average_hint_level,
                    item.slug,
                ),
            ).slug
        return DashboardView(
            profile=profile,
            patterns=patterns,
            recent_attempts=recent,
            continue_problem=continue_problem,
            weakest_pattern=weakest,
        )

    async def add_manual_mistake(
        self, slug: str, attempt_id: int, mistake_type: str, note: str | None
    ) -> Mistake:
        if mistake_type not in MISTAKE_TYPES:
            raise ValueError(f"unknown mistake type: {mistake_type}")
        mistake = (
            await self.session.execute(
                select(Mistake).where(Mistake.attempt_id == attempt_id)
            )
        ).scalar_one_or_none()
        if mistake is None:
            mistake = Mistake(
                problem_slug=slug,
                attempt_id=attempt_id,
                type=mistake_type,
                source="manual",
                note=note,
                created_at=datetime.now(UTC),
            )
            self.session.add(mistake)
        else:
            mistake.type = mistake_type
            mistake.source = "manual"
            if note is not None:
                mistake.note = note
        await self.session.commit()
        return mistake
