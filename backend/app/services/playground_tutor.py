"""Playground tutor context assembly and streaming service."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.content.schema import Technique
from app.db.models import (
    PlaygroundAttempt,
    PlaygroundStageProgress,
    PlaygroundTutorMessage,
)
from app.playground.loader import PlaygroundRegistry
from app.playground.schema import PlaygroundProject, PlaygroundStage
from app.services.tutor_prompts import render_playground_system_prompt
from app.services.tutor_providers import TutorProvider


@dataclass
class PlaygroundTutorContext:
    system: str
    messages: list[dict[str, str]]


def build_playground_context(
    project: PlaygroundProject,
    stage: PlaygroundStage,
    max_hint_level: int,
    code: str,
    attempts: list[dict] | None,
    scenario_summary: str | None,
    history: list[dict[str, str]],
    max_tokens: int,
    techniques: list[Technique] | None = None,
) -> PlaygroundTutorContext:
    system = render_playground_system_prompt(
        project_title=project.meta.title,
        domain=project.meta.domain,
        stage=stage,
        max_hint_level=max_hint_level,
        code=code[:4000],
        attempts=attempts,
        scenario_summary=scenario_summary,
        techniques=techniques,
    )
    system = system[: max_tokens * 4]
    messages: list[dict[str, str]] = []
    for message in history[-12:]:
        role = message.get("role")
        if role in ("user", "assistant"):
            messages.append(
                {
                    "role": role,
                    "content": str(message.get("content", ""))[:1500],
                }
            )
    return PlaygroundTutorContext(system=system, messages=messages)


class PlaygroundTutorService:
    def __init__(
        self,
        session: AsyncSession,
        playground: PlaygroundRegistry,
        provider: TutorProvider,
        max_context_tokens: int = 6000,
        techniques: list[Technique] | None = None,
    ) -> None:
        self.session = session
        self.playground = playground
        self.provider = provider
        self.max_context_tokens = max_context_tokens
        self.techniques = techniques

    @staticmethod
    def _scenario_summary(
        stage: PlaygroundStage, scenario_id: str | None
    ) -> str | None:
        if scenario_id is None:
            return None
        for scenario in stage.scenarios:
            if scenario.id == scenario_id:
                return (
                    f"{scenario.title}: {scenario.description}; "
                    f"args={json.dumps(scenario.args)} "
                    f"(scenario id: {scenario.id})"
                )
        raise KeyError(scenario_id)

    async def _max_hint_level(
        self, project_slug: str, stage_slug: str
    ) -> int:
        level = (
            await self.session.execute(
                select(PlaygroundStageProgress.max_hint_level).where(
                    PlaygroundStageProgress.project_slug == project_slug,
                    PlaygroundStageProgress.stage_slug == stage_slug,
                )
            )
        ).scalar_one_or_none()
        return int(level) if level is not None else 0

    async def _history(
        self, project_slug: str, stage_slug: str
    ) -> list[dict[str, str]]:
        rows = (
            await self.session.execute(
                select(PlaygroundTutorMessage)
                .where(
                    PlaygroundTutorMessage.project_slug == project_slug,
                    PlaygroundTutorMessage.stage_slug == stage_slug,
                )
                .order_by(PlaygroundTutorMessage.id.desc())
                .limit(12)
            )
        ).scalars().all()
        return [
            {"role": row.role, "content": row.content} for row in reversed(rows)
        ]

    async def history(
        self, project_slug: str, stage_slug: str
    ) -> list[PlaygroundTutorMessage]:
        return list(
            (
                await self.session.execute(
                    select(PlaygroundTutorMessage)
                    .where(
                        PlaygroundTutorMessage.project_slug == project_slug,
                        PlaygroundTutorMessage.stage_slug == stage_slug,
                    )
                    .order_by(PlaygroundTutorMessage.id)
                )
            ).scalars().all()
        )

    async def _recent_attempts(
        self, project_slug: str, stage_slug: str
    ) -> list[dict]:
        rows = (
            await self.session.execute(
                select(PlaygroundAttempt)
                .where(
                    PlaygroundAttempt.project_slug == project_slug,
                    PlaygroundAttempt.stage_slug == stage_slug,
                )
                .order_by(PlaygroundAttempt.id.desc())
                .limit(5)
            )
        ).scalars().all()
        return [
            {
                "kind": row.kind,
                "status": row.status,
                "passed": row.passed,
                "total": row.total,
            }
            for row in rows
        ]

    async def stream(
        self,
        project_slug: str,
        stage_slug: str,
        code: str,
        message: str,
        scenario_id: str | None = None,
    ) -> AsyncIterator[dict[str, object]]:
        project = self.playground.project(project_slug)
        stage = self.playground.stage(project_slug, stage_slug)
        scenario_summary = self._scenario_summary(stage, scenario_id)
        try:
            max_level = await self._max_hint_level(project_slug, stage_slug)
            attempts = await self._recent_attempts(project_slug, stage_slug)
            history = await self._history(project_slug, stage_slug)
            context = build_playground_context(
                project,
                stage,
                max_level,
                code,
                attempts,
                scenario_summary,
                history,
                self.max_context_tokens,
                techniques=self.techniques,
            )
            self.session.add(
                PlaygroundTutorMessage(
                    project_slug=project_slug,
                    stage_slug=stage_slug,
                    role="user",
                    content=message,
                    created_at=datetime.now(UTC),
                )
            )
            await self.session.commit()
            context.messages.append({"role": "user", "content": message})

            parts: list[str] = []
            async for chunk in self.provider.stream(
                context.system, context.messages
            ):
                parts.append(chunk)
                yield {"type": "delta", "text": chunk}

            self.session.add(
                PlaygroundTutorMessage(
                    project_slug=project_slug,
                    stage_slug=stage_slug,
                    role="assistant",
                    content="".join(parts),
                    created_at=datetime.now(UTC),
                )
            )
            await self.session.commit()
            yield {"type": "done"}
        except Exception as exc:  # noqa: BLE001 - surface a safe SSE error
            yield {"type": "error", "message": str(exc)}

    async def clear(self, project_slug: str, stage_slug: str) -> None:
        rows = (
            await self.session.execute(
                select(PlaygroundTutorMessage).where(
                    PlaygroundTutorMessage.project_slug == project_slug,
                    PlaygroundTutorMessage.stage_slug == stage_slug,
                )
            )
        ).scalars().all()
        for row in rows:
            await self.session.delete(row)
        await self.session.commit()
