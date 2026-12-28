"""Tutor context assembly and streaming service."""

from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.content.registry import ContentRegistry
from app.content.schema import Hint, PatternContent, Problem, Technique
from app.db.models import Attempt, HintReveal, ProblemProgress, TutorMessage
from app.services.tutor_prompts import render_system_prompt
from app.services.tutor_providers import TutorProvider


@dataclass
class TutorContext:
    system: str
    messages: list[dict[str, str]]


def build_context(
    problem: Problem,
    pattern: PatternContent,
    revealed_hints: list[Hint],
    max_hint_level: int,
    code: str,
    last_attempt: dict | None,
    messages: list[dict[str, str]],
    max_tokens: int,
    recent_attempts: list[dict] | None = None,
    debrief: bool = False,
    techniques: list[Technique] | None = None,
) -> TutorContext:
    visible_hints = [
        hint for hint in revealed_hints if hint.level <= max_hint_level
    ]
    system = render_system_prompt(
        problem=problem,
        pattern=pattern,
        revealed_hints=visible_hints,
        max_hint_level=max_hint_level,
        code=code[:4000],
        last_attempt=last_attempt,
        recent_attempts=recent_attempts,
        debrief=debrief,
        techniques=techniques,
    )
    system = system[: max_tokens * 4]
    history: list[dict[str, str]] = []
    for message in messages[-12:]:
        role = message.get("role")
        if role in ("user", "assistant"):
            history.append(
                {
                    "role": role,
                    "content": str(message.get("content", ""))[:1500],
                }
            )
    return TutorContext(system=system, messages=history)


class TutorService:
    def __init__(
        self,
        session: AsyncSession,
        content: ContentRegistry,
        provider: TutorProvider,
        max_context_tokens: int = 6000,
    ) -> None:
        self.session = session
        self.content = content
        self.provider = provider
        self.max_context_tokens = max_context_tokens

    async def _max_hint_level(self, slug: str) -> int:
        progress = await self.session.get(ProblemProgress, slug)
        return progress.max_hint_level if progress else 0

    async def _revealed_hints(self, slug: str, problem: Problem) -> list[Hint]:
        levels = set(
            (
                await self.session.execute(
                    select(HintReveal.level).where(
                        HintReveal.problem_slug == slug
                    )
                )
            )
            .scalars()
            .all()
        )
        return [hint for hint in problem.hints if hint.level in levels]

    async def _last_attempt(self, slug: str) -> dict | None:
        attempt = (
            await self.session.execute(
                select(Attempt)
                .where(Attempt.problem_slug == slug)
                .order_by(Attempt.id.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if attempt is None:
            return None
        return {
            "status": attempt.status,
            "passed": attempt.passed,
            "total": attempt.total,
        }

    async def _recent_attempts(
        self, slug: str, limit: int = 5
    ) -> list[dict]:
        rows = (
            await self.session.execute(
                select(Attempt)
                .where(Attempt.problem_slug == slug)
                .order_by(Attempt.id.desc())
                .limit(limit)
            )
        ).scalars().all()
        return [
            {
                "mode": row.mode,
                "status": row.status,
                "passed": row.passed,
                "total": row.total,
            }
            for row in rows
        ]

    async def _attempt_for_debrief(
        self, slug: str, attempt_id: int | None
    ) -> tuple[dict, str] | None:
        query = select(Attempt).where(Attempt.problem_slug == slug)
        if attempt_id is not None:
            query = query.where(Attempt.id == attempt_id)
        attempt = (
            await self.session.execute(
                query.order_by(Attempt.id.desc()).limit(1)
            )
        ).scalar_one_or_none()
        if attempt is None:
            if attempt_id is not None:
                raise ValueError(
                    f"attempt {attempt_id} not found for this problem"
                )
            return None
        return (
            {
                "status": attempt.status,
                "passed": attempt.passed,
                "total": attempt.total,
            },
            attempt.code,
        )

    async def _history(self, slug: str) -> list[dict[str, str]]:
        rows = (
            await self.session.execute(
                select(TutorMessage)
                .where(TutorMessage.problem_slug == slug)
                .order_by(TutorMessage.id.desc())
                .limit(12)
            )
        ).scalars().all()
        return [
            {"role": row.role, "content": row.content} for row in reversed(rows)
        ]

    async def stream(
        self,
        slug: str,
        code: str,
        message: str,
        mode: str = "chat",
        attempt_id: int | None = None,
    ) -> AsyncIterator[dict[str, object]]:
        try:
            problem = self.content.problem(slug)
            pattern = self.content.pattern(problem.meta.pattern)
            max_level = await self._max_hint_level(slug)
            revealed = await self._revealed_hints(slug, problem)
            recent = await self._recent_attempts(slug)
            last_attempt: dict | None = None
            if mode == "debrief":
                loaded = await self._attempt_for_debrief(slug, attempt_id)
                if loaded is not None:
                    last_attempt, code = loaded
                else:
                    last_attempt = await self._last_attempt(slug)
            else:
                last_attempt = await self._last_attempt(slug)
            history = await self._history(slug)
            context = build_context(
                problem,
                pattern,
                revealed,
                max_level,
                code,
                last_attempt,
                history,
                self.max_context_tokens,
                recent_attempts=recent,
                debrief=(mode == "debrief"),
                techniques=self.content.techniques(),
            )

            self.session.add(
                TutorMessage(
                    problem_slug=slug,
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
                TutorMessage(
                    problem_slug=slug,
                    role="assistant",
                    content="".join(parts),
                    created_at=datetime.now(UTC),
                )
            )
            await self.session.commit()
            yield {"type": "done"}
        except Exception as exc:  # noqa: BLE001 - surface a safe SSE error
            yield {"type": "error", "message": str(exc)}

    async def clear(self, slug: str) -> None:
        rows = (
            await self.session.execute(
                select(TutorMessage).where(TutorMessage.problem_slug == slug)
            )
        ).scalars().all()
        for row in rows:
            await self.session.delete(row)
        await self.session.commit()
