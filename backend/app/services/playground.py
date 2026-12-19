"""Playground catalog, progress, and hint service."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.core.mastery import attributed_hint_level
from app.db.models import (
    PlaygroundAttempt,
    PlaygroundHintReveal,
    PlaygroundStageProgress,
)
from app.playground.loader import PlaygroundRegistry
from app.playground.schema import PlaygroundProject, PlaygroundStage
from app.services.runner import RunResult


@dataclass
class StageProgressView:
    completed: bool
    completed_at: datetime | None
    independent_completed: bool
    max_hint_level: int
    reference_revealed: bool


@dataclass
class ProjectSummaryView:
    project: PlaygroundProject
    stages_completed: int
    started: bool
    completed: bool
    resume_stage_slug: str | None


class PlaygroundHintOrderError(Exception):
    """Raised when a playground hint is requested out of order."""


def hint_text(stage: PlaygroundStage, level: int) -> str:
    if level == 5:
        return stage.reference_code
    return next(hint.text for hint in stage.hints if hint.level == level)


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
