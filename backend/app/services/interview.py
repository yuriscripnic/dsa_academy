"""Interview session orchestration."""

import random
import re
from collections.abc import AsyncIterator
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.content.registry import ContentRegistry
from app.content.schema import Problem
from app.db.models import Attempt, InterviewMessage, InterviewSession
from app.services.tutor_providers import DisabledProvider, TutorProvider

DIFFICULTIES: dict[str, tuple[set[str], int]] = {
    "senior": ({"beginner", "intermediate"}, 35 * 60),
    "senior_plus": ({"intermediate", "advanced"}, 45 * 60),
    "staff": ({"advanced"}, 60 * 60),
}
OPENING_MESSAGE = (
    "I'll be your interviewer today. Read the problem, then walk me through "
    "your approach before you code. Ask me any clarifying questions."
)


class InterviewClosedError(Exception):
    pass


def _aware(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=UTC)


class InterviewService:
    def __init__(
        self,
        session: AsyncSession,
        content: ContentRegistry,
        provider: TutorProvider,
        max_context_tokens: int = 6000,
        rng: random.Random | None = None,
    ) -> None:
        self.session = session
        self.content = content
        self.provider = provider
        self.max_context_tokens = max_context_tokens
        self.rng = rng or random.Random()

    async def create_session(self, difficulty: str) -> InterviewSession:
        allowed, time_limit = DIFFICULTIES[difficulty]
        previous = await self.recent(limit=1)
        exclude = previous[0].problem_slug if previous else None
        pool = [
            problem
            for problem in self.content.problems()
            if problem.meta.difficulty in allowed
        ]
        if not pool:
            pool = self.content.problems()
        if exclude and len(pool) > 1:
            pool = [
                problem for problem in pool if problem.meta.slug != exclude
            ]
        problem = self.rng.choice(pool)
        now = datetime.now(UTC)
        session = InterviewSession(
            problem_slug=problem.meta.slug,
            difficulty=difficulty,
            time_limit_s=time_limit,
            started_at=now,
            status="active",
        )
        self.session.add(session)
        await self.session.flush()
        self.session.add(
            InterviewMessage(
                session_id=session.id,
                role="assistant",
                content=OPENING_MESSAGE,
                created_at=now,
            )
        )
        await self.session.commit()
        await self.session.refresh(session)
        return session

    async def recent(self, limit: int = 10) -> list[InterviewSession]:
        rows = (
            await self.session.execute(
                select(InterviewSession)
                .order_by(InterviewSession.id.desc())
                .limit(limit)
            )
        ).scalars().all()
        return list(rows)

    async def get(self, session_id: int) -> InterviewSession:
        session = await self.session.get(InterviewSession, session_id)
        if session is None:
            raise KeyError(session_id)
        return session

    async def messages(self, session_id: int) -> list[InterviewMessage]:
        rows = (
            await self.session.execute(
                select(InterviewMessage)
                .where(InterviewMessage.session_id == session_id)
                .order_by(InterviewMessage.id)
            )
        ).scalars().all()
        return list(rows)

    def problem_payload(self, problem: Problem) -> dict[str, Any]:
        return {
            "slug": problem.meta.slug,
            "title": problem.meta.title,
            "difficulty": problem.meta.difficulty,
            "estimated_minutes": problem.meta.estimated_minutes,
            "function_name": problem.meta.function_name,
            "parameters": [
                {"name": parameter.name, "type": parameter.type}
                for parameter in problem.meta.parameters
            ],
            "return_type": problem.meta.return_type,
            "statement": problem.statement,
            "examples": [
                {"args": case.args, "expected": case.expected}
                for case in problem.tests
                if case.visible
            ],
            "starter_code": problem.starter_code,
        }

    async def _in_session_attempts(
        self, session: InterviewSession
    ) -> list[dict[str, Any]]:
        rows = (
            await self.session.execute(
                select(Attempt)
                .where(
                    Attempt.problem_slug == session.problem_slug,
                    Attempt.created_at >= session.started_at,
                )
                .order_by(Attempt.id.desc())
                .limit(5)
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

    def _chat_system(
        self,
        session: InterviewSession,
        problem: Problem,
        code: str,
        attempts: list[dict[str, Any]],
        elapsed_s: int,
    ) -> str:
        signature = ", ".join(
            f"{parameter.name}: {parameter.type}"
            for parameter in problem.meta.parameters
        )
        attempt_text = "\n".join(
            f"- {item['mode']} {item['status']} "
            f"{item['passed']}/{item['total']}"
            for item in attempts
        ) or "No in-session attempts yet."
        role = session.difficulty.replace("_", " ")
        return (
            f"You are a {role} software engineer conducting a coding "
            "interview. Assess and coach; do not solve.\n"
            "- Ask clarifying questions and probe the candidate's reasoning.\n"
            "- Do not name the pattern unless the candidate does; ask them to "
            "name it.\n"
            "- Do not provide a complete solution or pasteable code; nudge with "
            "questions.\n"
            "- Ask about time and space complexity, edge cases, and trade-offs.\n"
            "- One question at a time, under 120 words.\n"
            "- Never invent or reveal hidden tests.\n"
            f"# Problem\n{problem.statement}\n"
            f"Entry point: `{problem.meta.function_name}({signature}) -> "
            f"{problem.meta.return_type}`\n"
            f"# Time\n{elapsed_s // 60} of {session.time_limit_s // 60} "
            "minutes used.\n"
            f"# Candidate code\n```python\n{code[:6000]}\n```\n"
            f"# In-session attempts\n{attempt_text}\n"
        )

    async def stream_chat(
        self, session_id: int, message: str, code: str
    ) -> AsyncIterator[dict[str, object]]:
        session = await self.get(session_id)
        if session.status != "active":
            raise InterviewClosedError("interview is finished")
        if isinstance(self.provider, DisabledProvider):
            yield {"type": "error", "message": "interviewer is not configured"}
            return
        problem = self.content.problem(session.problem_slug)
        history = await self.messages(session_id)
        attempts = await self._in_session_attempts(session)
        elapsed = max(
            0,
            int(
                (datetime.now(UTC) - _aware(session.started_at)).total_seconds()
            ),
        )
        system = self._chat_system(session, problem, code, attempts, elapsed)
        payload = [
            {"role": row.role, "content": row.content}
            for row in history[-12:]
        ]
        self.session.add(
            InterviewMessage(
                session_id=session_id,
                role="user",
                content=message,
                created_at=datetime.now(UTC),
            )
        )
        await self.session.commit()
        payload.append({"role": "user", "content": message})
        parts: list[str] = []
        try:
            async for chunk in self.provider.stream(system, payload):
                parts.append(chunk)
                yield {"type": "delta", "text": chunk}
        except Exception as exc:  # noqa: BLE001 - surface a safe SSE error
            yield {"type": "error", "message": str(exc)}
            return
        self.session.add(
            InterviewMessage(
                session_id=session_id,
                role="assistant",
                content="".join(parts),
                created_at=datetime.now(UTC),
            )
        )
        await self.session.commit()
        yield {"type": "done"}

    def _report_system(
        self,
        session: InterviewSession,
        problem: Problem,
        code: str,
        attempts: list[dict[str, Any]],
        elapsed_s: int,
        messages: list[InterviewMessage],
    ) -> str:
        attempt_text = "\n".join(
            f"- {item['mode']} {item['status']} "
            f"{item['passed']}/{item['total']}"
            for item in attempts
        ) or "No in-session attempts."
        transcript = "\n".join(
            f"{row.role}: {row.content[:1500]}" for row in messages[-20:]
        )
        return (
            "You are writing a written interview report for the candidate. "
            "Use Markdown. Start with exactly one line: `Verdict: Strong`, "
            "`Verdict: Solid`, or `Verdict: Needs work`.\n"
            "Sections: ## What went well, ## What to improve, ## Complexity, "
            "## Follow-up questions, ## Next step. Be specific and concise. "
            "Never invent hidden test details.\n"
            f"# Problem\n{problem.statement}\n"
            f"# Time\n{elapsed_s // 60} of {session.time_limit_s // 60} "
            "minutes.\n"
            f"# Attempts\n{attempt_text}\n"
            f"# Final code\n```python\n{code[:6000]}\n```\n"
            f"# Transcript\n{transcript}\n"
        )

    def _fallback_report(
        self, attempts: list[dict[str, Any]], elapsed_s: int
    ) -> str:
        passed = any(item["status"] == "passed" for item in attempts)
        verdict = "Solid" if passed else "Needs work"
        return (
            f"Verdict: {verdict}\n\n"
            "## What went well\n"
            f"You used {len(attempts)} attempt(s) in "
            f"{elapsed_s // 60} minute(s).\n\n"
            "## What to improve\n"
            "The mentor model is not configured, so this report is limited to "
            "run facts.\n\n"
            "## Complexity\n"
            "State the time and space complexity of your final approach.\n\n"
            "## Follow-up questions\n"
            "- What is the time and space complexity of your final approach?\n"
            "- Which edge case would you test first?\n\n"
            "## Next step\n"
            "Re-run your final solution and write down the invariant it "
            "maintains.\n"
        )

    async def stream_report(
        self, session_id: int, code: str
    ) -> AsyncIterator[dict[str, object]]:
        session = await self.get(session_id)
        if session.status == "finished":
            if session.report:
                yield {"type": "delta", "text": session.report}
            yield {"type": "done"}
            return
        problem = self.content.problem(session.problem_slug)
        messages = await self.messages(session_id)
        attempts = await self._in_session_attempts(session)
        elapsed = max(
            0,
            int(
                (datetime.now(UTC) - _aware(session.started_at)).total_seconds()
            ),
        )
        if isinstance(self.provider, DisabledProvider):
            report = self._fallback_report(attempts, elapsed)
            yield {"type": "delta", "text": report}
        else:
            system = self._report_system(
                session, problem, code, attempts, elapsed, messages
            )
            parts: list[str] = []
            failed = False
            try:
                async for chunk in self.provider.stream(
                    system, [{"role": "user", "content": "Write the report."}]
                ):
                    parts.append(chunk)
                    yield {"type": "delta", "text": chunk}
            except Exception as exc:  # noqa: BLE001 - surface a safe SSE error
                failed = True
                yield {"type": "error", "message": str(exc)}
            partial = "".join(parts).strip()
            if failed or not partial:
                fallback = self._fallback_report(attempts, elapsed)
                if partial:
                    addition = f"\n\n---\n\n{fallback}"
                    report = partial + addition
                    yield {"type": "delta", "text": addition}
                else:
                    report = fallback
                    yield {"type": "delta", "text": fallback}
            else:
                report = partial
        session.report = report
        session.verdict = parse_verdict(report)
        session.status = "finished"
        session.finished_at = datetime.now(UTC)
        await self.session.commit()
        yield {"type": "done"}


_VERDICT_RE = re.compile(
    r"^\W*verdict\W*[:\-]\s*(strong|solid|needs work)\b",
    re.IGNORECASE | re.MULTILINE,
)


def parse_verdict(text: str) -> str:
    match = _VERDICT_RE.search(text)
    if not match:
        return "needs_work"
    value = match.group(1).lower()
    return "needs_work" if value == "needs work" else value
