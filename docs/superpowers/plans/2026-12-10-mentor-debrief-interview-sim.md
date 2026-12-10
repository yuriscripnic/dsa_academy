# Mentor Debrief and Interview Simulation (Lite) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a provider-agnostic OpenAI-compatible LLM backend, grow the problem-page tutor into a mentor with a post-submission debrief, and add a conversational timed interview mode with a written report.

**Architecture:** A new `OpenAICompatibleProvider` streams Chat Completions over `httpx`; `build_provider` selects it by configuration and keeps Anthropic as an option. The mentor reuses the existing tutor service with richer prompt context and a debrief mode. Interview sessions get two new tables, a service for selection/chat/report, a router, and a dedicated React page.

**Tech Stack:** FastAPI, async SQLAlchemy + SQLite, httpx, Pydantic v2, pytest; React 19, TypeScript, TanStack Query, CodeMirror, react-markdown, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-mentor-debrief-interview-sim-design.md`

## Global Constraints

- Local, single-user, bind `127.0.0.1`, no auth.
- Hidden test inputs, expected values, and actual values never leave the server.
- Secrets come from the environment only; never write them to the database, logs, or repository.
- New tables only; the app uses `metadata.create_all`, so do not alter existing tables.
- `make check` must pass at the end: ruff, mypy, pytest, oxlint, tsc, vitest.
- Use `backend/.venv/bin/pytest` and `.venv/bin/ruff`/`.venv/bin/mypy` directly; `uv run` can exit 120 silently.
- Python 3.12; line length 100; `asyncio_mode = "auto"`.
- The default provider is `openai`, `openai_model` is `deepseek-v4.1-flash`, and `openai_base_url` is `https://opencode.ai/inference/go/openai/v1`.
- Provider errors must never include the API key or request headers.

## Review Focus

1. A remote OpenAI-compatible URL with no key must not count as configured; local URLs must work without a key.
2. `reasoning_content` deltas must never reach the UI; only `content` is streamed.
3. A debrief requested after editing must analyze the stored `Attempt.code`, not the editor buffer.
4. An interview session must never expose the pattern, tags, complexity, hints, or reference before it finishes.
5. A disabled provider or mid-stream failure must still leave the interview finishable with a deterministic report and must emit an SSE `error` event rather than hanging.

## File Structure

Backend:

- `backend/app/config.py` — add `openai_base_url`, `openai_api_key`, `openai_extra_headers`; change defaults.
- `backend/app/services/tutor_providers.py` — `ProviderError`, `OpenAICompatibleProvider`, `build_provider`, `has_openai_configuration`, local-URL rule.
- `backend/app/api/meta.py` — report the built provider and active model.
- `backend/app/services/tutor_prompts.py` — pattern context, attempt history, debrief addendum.
- `backend/app/services/tutor.py` — load pattern/attempts, debrief attempt code, recent attempts.
- `backend/app/schemas/tutor.py` — `mode`, `attempt_id`.
- `backend/app/api/tutor.py` — pass the new request fields.
- `backend/app/db/models.py` — `InterviewSession`, `InterviewMessage`.
- `backend/app/services/interview.py` — selection, session lifecycle, chat/report streaming, prompts, verdict parsing.
- `backend/app/schemas/interview.py` — request/response models.
- `backend/app/api/interview.py` — router.
- `backend/app/api/deps.py` — `get_interview_service`.
- `backend/app/main.py` — include the interview router.
- `backend/pyproject.toml` — move `httpx` to runtime dependencies.

Frontend:

- `frontend/src/lib/sse.ts` — shared SSE parser.
- `frontend/src/hooks/useTutorStream.ts` — use the parser; send options.
- `frontend/src/components/TutorPanel.tsx` — Mentor UI, quick prompts, debrief signal.
- `frontend/src/components/ResultsPanel.tsx` — optional debrief button.
- `frontend/src/pages/Problem.tsx` — wire the debrief signal.
- `frontend/src/api/types.ts` — interview types.
- `frontend/src/hooks/queries.ts` — interview queries.
- `frontend/src/hooks/useInterviewStream.ts` — interview chat/report streaming.
- `frontend/src/pages/Interview.tsx` — setup/session route.
- `frontend/src/components/InterviewSetup.tsx`, `InterviewWorkspace.tsx`, `InterviewReport.tsx` — interview UI.
- `frontend/src/App.tsx`, `frontend/src/components/AppShell.tsx` — routes and nav.

## Task 1: OpenAI-compatible provider and settings

**Files:**
- Modify: `backend/app/config.py`
- Modify: `backend/app/services/tutor_providers.py`
- Modify: `backend/app/api/meta.py`
- Modify: `backend/pyproject.toml`
- Create: `backend/tests/test_tutor_providers.py`
- Modify: `backend/tests/test_config.py`
- Modify: `backend/tests/test_api_meta.py`

**Interfaces:**
- Consumes: nothing new.
- Produces:
  - `ProviderError(Exception)`.
  - `OpenAICompatibleProvider(*, base_url: str, model: str, api_key: str | None = None, extra_headers: dict[str, str] | None = None, max_tokens: int = 2500, client: httpx.AsyncClient | None = None)` with `async def stream(self, system: str, messages: list[dict[str, str]]) -> AsyncIterator[str]`.
  - `has_openai_configuration(settings: Settings) -> bool`.
  - `build_provider(settings: Settings) -> TutorProvider` (existing name, extended).
  - Settings fields: `openai_base_url: str`, `openai_api_key: SecretStr | None`, `openai_extra_headers: dict[str, str]`.

- [ ] **Step 1: Write failing provider tests**

Create `backend/tests/test_tutor_providers.py`:

```python
import json

import httpx
import pytest

from app.config import Settings
from app.services.tutor_providers import (
    DisabledProvider,
    OpenAICompatibleProvider,
    ProviderError,
    build_provider,
)


def sse(*events: str) -> bytes:
    return "".join(f"data: {event}\n\n" for event in events).encode()


async def test_openai_provider_streams_content_and_ignores_reasoning():
    captured: dict[str, object] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["headers"] = dict(request.headers)
        captured["body"] = request.read().decode()
        return httpx.Response(
            200,
            content=sse(
                '{"choices":[{"delta":{"reasoning_content":"think"}}]}',
                '{"choices":[{"delta":{"content":"hello"}}]}',
                '{"choices":[{"delta":{"content":" world"}}]}',
                "[DONE]",
            ),
            headers={"content-type": "text/event-stream"},
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    provider = OpenAICompatibleProvider(
        base_url="https://llm.test/v1",
        model="test-model",
        api_key="secret",
        extra_headers={"x-extra": "1"},
        client=client,
    )
    chunks = [
        chunk
        async for chunk in provider.stream(
            "sys", [{"role": "user", "content": "hi"}]
        )
    ]
    await client.aclose()

    assert chunks == ["hello", " world"]
    assert captured["url"] == "https://llm.test/v1/chat/completions"
    headers = captured["headers"]
    assert headers["authorization"] == "Bearer secret"
    assert headers["x-extra"] == "1"
    body = json.loads(captured["body"])
    assert body["model"] == "test-model"
    assert body["stream"] is True
    assert body["messages"][0] == {"role": "system", "content": "sys"}


async def test_openai_provider_raises_on_http_error():
    client = httpx.AsyncClient(
        transport=httpx.MockTransport(
            lambda request: httpx.Response(401, text="bad key")
        )
    )
    provider = OpenAICompatibleProvider(
        base_url="https://llm.test/v1", model="m", api_key="k", client=client
    )
    with pytest.raises(ProviderError, match="401"):
        [chunk async for chunk in provider.stream("s", [])]
    await client.aclose()


def test_remote_provider_without_a_key_is_disabled(monkeypatch):
    for name in ("OPENCODE_API_KEY", "OPENAI_API_KEY", "DSA_OPENAI_API_KEY"):
        monkeypatch.delenv(name, raising=False)
    settings = Settings(
        tutor_provider="openai",
        openai_base_url="https://llm.example/v1",
        openai_api_key=None,
    )
    assert isinstance(build_provider(settings), DisabledProvider)


def test_keyless_loopback_provider_is_allowed(monkeypatch):
    for name in ("OPENCODE_API_KEY", "OPENAI_API_KEY", "DSA_OPENAI_API_KEY"):
        monkeypatch.delenv(name, raising=False)
    settings = Settings(
        tutor_provider="openai",
        openai_base_url="http://127.0.0.1:11434/v1",
        openai_api_key=None,
    )
    assert isinstance(build_provider(settings), OpenAICompatibleProvider)


def test_opencode_provider_sends_a_session_header():
    settings = Settings(
        tutor_provider="openai",
        openai_base_url="https://opencode.ai/inference/go/openai/v1",
        openai_api_key="key",
    )
    provider = build_provider(settings)
    assert isinstance(provider, OpenAICompatibleProvider)
    assert provider.extra_headers["x-opencode-session"]


def test_openai_defaults():
    settings = Settings(_env_file=None)
    assert settings.tutor_provider == "openai"
    assert settings.openai_model == "deepseek-v4.1-flash"
    assert settings.openai_base_url == (
        "https://opencode.ai/inference/go/openai/v1"
    )
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_tutor_providers.py -q`
Expected: FAIL with `ImportError`/`AttributeError` for `OpenAICompatibleProvider`.

- [ ] **Step 3: Add settings**

In `backend/app/config.py`, import `AliasChoices`, `ipaddress`, and `urlsplit`; add:

```python
    tutor_provider: Literal["anthropic", "openai", "none"] = "openai"
    openai_model: str = "deepseek-v4.1-flash"
    openai_base_url: str = "https://opencode.ai/inference/go/openai/v1"
    openai_api_key: SecretStr | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "DSA_OPENAI_API_KEY", "OPENCODE_API_KEY", "OPENAI_API_KEY"
        ),
    )
    openai_extra_headers: dict[str, str] = Field(default_factory=dict)
```

Keep `tutor_model` (`claude-opus-5-5`) for Anthropic and `tutor_max_context_tokens`.

- [ ] **Step 4: Implement the provider**

In `backend/app/services/tutor_providers.py`, add `json`, `ipaddress`, `uuid`, `urlsplit`, and `httpx`. Add:

```python
class ProviderError(Exception):
    """Raised when an LLM endpoint rejects or breaks a request."""


def _is_local_base_url(url: str) -> bool:
    host = urlsplit(url).hostname or ""
    if host in {"localhost", "127.0.0.1", "::1"} or host.endswith(".local"):
        return True
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        return False
    return address.is_private or address.is_loopback


class OpenAICompatibleProvider:
    def __init__(
        self,
        *,
        base_url: str,
        model: str,
        api_key: str | None = None,
        extra_headers: dict[str, str] | None = None,
        max_tokens: int = 2500,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.api_key = api_key
        self.extra_headers = dict(extra_headers or {})
        self.max_tokens = max_tokens
        self._client = client

    async def stream(
        self, system: str, messages: list[dict[str, str]]
    ) -> AsyncIterator[str]:
        payload = {
            "model": self.model,
            "messages": [{"role": "system", "content": system}, *messages],
            "stream": True,
            "max_tokens": self.max_tokens,
        }
        headers = {"Content-Type": "application/json", **self.extra_headers}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        client = self._client or httpx.AsyncClient(
            timeout=httpx.Timeout(10.0, read=180.0)
        )
        try:
            async with client.stream(
                "POST",
                f"{self.base_url}/chat/completions",
                json=payload,
                headers=headers,
            ) as response:
                if response.status_code >= 400:
                    body = (await response.aread()).decode("utf-8", "replace")[:300]
                    raise ProviderError(
                        f"provider returned {response.status_code}: {body}"
                    )
                async for line in response.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        break
                    try:
                        event = json.loads(data)
                    except json.JSONDecodeError:
                        continue
                    choices = event.get("choices") or []
                    if not choices:
                        continue
                    text = (choices[0].get("delta") or {}).get("content")
                    if text:
                        yield text
        finally:
            if self._client is None:
                await client.aclose()
```

Add a module-level session id and header helper:

```python
_OPENCODE_SESSION_ID = str(uuid.uuid4())


def _provider_headers(base_url: str, extra: dict[str, str]) -> dict[str, str]:
    headers = dict(extra)
    if (
        (urlsplit(base_url).hostname or "") == "opencode.ai"
        and "x-opencode-session" not in headers
    ):
        headers["x-opencode-session"] = _OPENCODE_SESSION_ID
    return headers
```

Add `has_openai_configuration` and extend `build_provider`:

```python
def has_openai_configuration(settings: Settings) -> bool:
    if settings.tutor_provider != "openai":
        return False
    if not settings.openai_base_url or not settings.openai_model:
        return False
    return settings.openai_api_key is not None or _is_local_base_url(
        settings.openai_base_url
    )


def build_provider(settings: Settings) -> TutorProvider:
    if settings.tutor_provider == "openai" and has_openai_configuration(settings):
        key = (
            settings.openai_api_key.get_secret_value()
            if settings.openai_api_key is not None
            else None
        )
        return OpenAICompatibleProvider(
            base_url=settings.openai_base_url,
            model=settings.openai_model,
            api_key=key,
            extra_headers=_provider_headers(
                settings.openai_base_url, settings.openai_extra_headers
            ),
        )
    key = (
        settings.anthropic_api_key.get_secret_value()
        if settings.anthropic_api_key is not None
        else None
    )
    if settings.tutor_provider == "anthropic" and (
        key is not None or has_anthropic_credentials(settings)
    ):
        return AnthropicProvider(settings.tutor_model, api_key=key)
    return DisabledProvider()
```

- [ ] **Step 5: Update `/api/config`**

In `backend/app/api/meta.py`, import `DisabledProvider` and `build_provider`; replace the `has_anthropic_credentials` logic with:

```python
    provider = build_provider(settings)
    model = (
        settings.openai_model
        if settings.tutor_provider == "openai"
        else settings.tutor_model
    )
    return ConfigOut(
        tutor_enabled=not isinstance(provider, DisabledProvider),
        tutor_provider=settings.tutor_provider,
        tutor_model=model,
        app_version=settings.app_version,
    )
```

- [ ] **Step 6: Add httpx to runtime dependencies**

In `backend/pyproject.toml`, move `"httpx>=0.27"` from `[dependency-groups].dev` to `[project].dependencies`.

- [ ] **Step 7: Run the provider tests**

Run: `cd backend && .venv/bin/pytest tests/test_tutor_providers.py tests/test_config.py tests/test_api_meta.py -q`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add backend/app/config.py backend/app/services/tutor_providers.py backend/app/api/meta.py backend/pyproject.toml backend/tests/test_tutor_providers.py backend/tests/test_config.py backend/tests/test_api_meta.py
git commit -m "feat: add OpenAI-compatible LLM provider"
```

## Task 2: Mentor context and debrief backend

**Files:**
- Modify: `backend/app/services/tutor_prompts.py`
- Modify: `backend/app/services/tutor.py`
- Modify: `backend/app/schemas/tutor.py`
- Modify: `backend/app/api/tutor.py`
- Modify: `backend/tests/test_tutor.py`
- Modify: `backend/tests/test_api_tutor.py`

**Interfaces:**
- Consumes: the existing `TutorProvider` protocol from Task 1.
- Produces:
  - `build_context(problem: Problem, pattern: PatternContent, revealed_hints: list[Hint], max_hint_level: int, code: str, last_attempt: dict | None, messages: list[dict[str, str]], max_tokens: int, recent_attempts: list[dict] | None = None, debrief: bool = False) -> TutorContext`.
  - `TutorService.stream(slug: str, code: str, message: str, mode: str = "chat", attempt_id: int | None = None) -> AsyncIterator[dict[str, object]]`.
  - `TutorService._recent_attempts(slug: str, limit: int = 5) -> list[dict]`.
  - `TutorService._attempt_for_debrief(slug: str, attempt_id: int | None) -> tuple[dict, str] | None`.
  - `TutorChatRequest(problem_slug: str, message: str, code: str = "", mode: Literal["chat", "debrief"] = "chat", attempt_id: int | None = None)`.

- [ ] **Step 1: Update and extend the tutor tests**

In `backend/tests/test_tutor.py`, load the bundle once per test and pass the pattern as the second argument. Replace each call of the form `build_context(problem, [], 0, ...)` with `build_context(problem, pattern, [], 0, ...)` after:

```python
bundle = load_content(ROOT / "content")
problem = bundle.problem("pair-sum-indices")
pattern = bundle.patterns[problem.meta.pattern]
```

Add:

```python
def test_prompt_includes_pattern_context():
    bundle = load_content(ROOT / "content")
    problem = bundle.problem("pair-sum-indices")
    pattern = bundle.patterns[problem.meta.pattern]
    context = build_context(problem, pattern, [], 0, "code", None, [], 6000)
    assert pattern.recognition_signals[0] in context.system
    assert pattern.common_mistakes[0] in context.system


class CapturingProvider:
    def __init__(self) -> None:
        self.system = ""

    async def stream(self, system, messages):
        self.system = system
        yield "ok"


async def test_debrief_uses_the_submitted_code(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    content = ContentRegistry(load_content(ROOT / "content"))
    async with session_factory(db)() as session:
        session.add(
            Attempt(
                problem_slug="pair-sum-indices",
                mode="submit",
                code="SUBMITTED-CODE",
                passed=5,
                total=7,
                status="failed",
                duration_ms=1,
                created_at=datetime.now(UTC),
            )
        )
        await session.commit()
        attempt_id = (
            await session.execute(select(Attempt.id))
        ).scalar_one()
        provider = CapturingProvider()
        service = TutorService(session, content, provider)
        chunks = [
            chunk
            async for chunk in service.stream(
                "pair-sum-indices",
                "EDITOR-CODE",
                "Debrief my last submission.",
                mode="debrief",
                attempt_id=attempt_id,
            )
        ]
    assert chunks == ["ok"]
    assert "SUBMITTED-CODE" in provider.system
    assert "EDITOR-CODE" not in provider.system
    assert "debrief" in provider.system.lower()
```

Add `from sqlalchemy import select` to the test imports.

- [ ] **Step 2: Run the tutor tests and verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_tutor.py -q`
Expected: FAIL with a missing positional argument or unexpected `mode` keyword.

- [ ] **Step 3: Add pattern context, attempts, and the debrief addendum to the prompt**

In `backend/app/services/tutor_prompts.py`, import `PatternContent`. Extend `render_system_prompt` with `pattern: PatternContent`, `recent_attempts: list[dict] | None = None`, and `debrief: bool = False`. Add helpers:

```python
def _pattern_section(pattern: PatternContent) -> str:
    return (
        f"# Pattern: {pattern.title}\n"
        f"Notes: {'; '.join(pattern.notes)}\n"
        f"Recognition signals: {'; '.join(pattern.recognition_signals)}\n"
        f"Use when: {'; '.join(pattern.use_when)}\n"
        f"Avoid when: {'; '.join(pattern.avoid_when)}\n"
        f"Typical complexity: {pattern.typical_complexity}\n"
        f"Common mistakes: {'; '.join(pattern.common_mistakes)}\n"
    )


def _attempts_section(attempts: list[dict] | None) -> str:
    if not attempts:
        return "No recent attempts."
    return "\n".join(
        f"- {item['mode']} {item['status']} {item['passed']}/{item['total']}"
        for item in attempts
    )


DEBRIEF_GUARDRAILS = """# Debrief mode
The student just submitted. Write a post-submission debrief: what went well,
the most important gap, one concrete next step, and one question. Under 200
words. Do not reveal hidden tests or the reference solution.
"""
```

Include `_pattern_section(pattern)` and `# Recent attempts\n{_attempts_section(recent_attempts)}` in the returned string, and append `DEBRIEF_GUARDRAILS` when `debrief` is true.

- [ ] **Step 4: Load the pattern, recent attempts, and debrief attempt in the service**

In `backend/app/services/tutor.py`, extend `build_context` with `pattern: PatternContent`, `recent_attempts: list[dict] | None = None`, and `debrief: bool = False`, passing them to `render_system_prompt`.

Add to `TutorService`:

```python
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
```

Change `stream` to `async def stream(self, slug, code, message, mode="chat", attempt_id=None)`. Inside, load

```python
            pattern = self.content.pattern(problem.meta.pattern)
            recent = await self._recent_attempts(slug)
            if mode == "debrief":
                loaded = await self._attempt_for_debrief(slug, attempt_id)
                if loaded is not None:
                    last_attempt, code = loaded
                else:
                    last_attempt = await self._last_attempt(slug)
            else:
                last_attempt = await self._last_attempt(slug)
```

and pass `pattern`, `recent_attempts=recent`, `debrief=(mode == "debrief")` to `build_context`. The existing outer `try/except` turns a `ValueError` into an SSE `error` event.

- [ ] **Step 5: Extend the request schema and route**

In `backend/app/schemas/tutor.py`:

```python
from typing import Literal

from pydantic import BaseModel


class TutorChatRequest(BaseModel):
    problem_slug: str
    message: str
    code: str = ""
    mode: Literal["chat", "debrief"] = "chat"
    attempt_id: int | None = None
```

In `backend/app/api/tutor.py`, pass `mode=request.mode, attempt_id=request.attempt_id` to `service.stream`.

- [ ] **Step 6: Run the tutor tests**

Run: `cd backend && .venv/bin/pytest tests/test_tutor.py tests/test_api_tutor.py -q`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add backend/app/services/tutor_prompts.py backend/app/services/tutor.py backend/app/schemas/tutor.py backend/app/api/tutor.py backend/tests/test_tutor.py backend/tests/test_api_tutor.py
git commit -m "feat: enrich the mentor with pattern context and debrief mode"
```

## Task 3: Interview data model and service

**Files:**
- Modify: `backend/app/db/models.py`
- Create: `backend/app/services/interview.py`
- Create: `backend/tests/test_interview.py`

**Interfaces:**
- Consumes: `ContentRegistry.problems()`, `ContentRegistry.problem()`, `TutorProvider`, `Attempt`.
- Produces:
  - `InterviewSession` with `id`, `problem_slug`, `difficulty`, `time_limit_s`, `started_at`, `finished_at`, `status`, `report`, `verdict`.
  - `InterviewMessage` with `id`, `session_id`, `role`, `content`, `created_at`.
  - `DIFFICULTIES: dict[str, tuple[set[str], int]]` — `senior` 35 min, `senior_plus` 45 min, `staff` 60 min.
  - `OPENING_MESSAGE: str`.
  - `InterviewClosedError(Exception)`.
  - `InterviewService(session: AsyncSession, content: ContentRegistry, provider: TutorProvider, max_context_tokens: int = 6000, rng: random.Random | None = None)`.
  - Methods: `create_session(difficulty: str) -> InterviewSession`, `recent(limit: int = 10) -> list[InterviewSession]`, `get(session_id: int) -> InterviewSession`, `messages(session_id: int) -> list[InterviewMessage]`, `stream_chat(session_id: int, message: str, code: str) -> AsyncIterator[dict[str, object]]`, `stream_report(session_id: int, code: str) -> AsyncIterator[dict[str, object]]`, `problem_payload(problem: Problem) -> dict`, `parse_verdict(text: str) -> str`.

- [ ] **Step 1: Write failing service tests**

Create `backend/tests/test_interview.py` with the fixtures and cases below.

```python
import random
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from app.content.registry import ContentRegistry, load_content
from app.db.models import Attempt, InterviewSession
from app.db.session import init_db, session_factory
from app.services.interview import (
    DIFFICULTIES,
    InterviewClosedError,
    InterviewService,
    parse_verdict,
)
from app.services.tutor_providers import DisabledProvider

ROOT = Path(__file__).resolve().parents[2]


class FakeProvider:
    async def stream(self, system, messages):
        if "interview report" in system.lower():
            yield "Verdict: Solid\n\n## What went well\nClear approach."
        else:
            yield "What is your approach?"


async def make_service(tmp_path, provider=None):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    content = ContentRegistry(load_content(ROOT / "content"))
    session = session_factory(db)()
    service = InterviewService(
        session,
        content,
        provider or DisabledProvider(),
        rng=random.Random(0),
    )
    return service


async def test_create_session_uses_the_difficulty_pool_and_time_limit(tmp_path):
    service = await make_service(tmp_path)
    created = await service.create_session("staff")
    problem = service.content.problem(created.problem_slug)
    payload = service.problem_payload(problem)
    messages = await service.messages(created.id)
    assert problem.meta.difficulty in DIFFICULTIES["staff"][0]
    assert created.time_limit_s == DIFFICULTIES["staff"][1]
    assert "pattern" not in payload and "tags" not in payload
    assert "reference_code" not in payload and "time_complexity" not in payload
    assert messages[0].role == "assistant"
    await service.session.close()


async def test_create_session_avoids_the_previous_problem(tmp_path):
    service = await make_service(tmp_path)
    first = await service.create_session("senior")
    second = await service.create_session("senior")
    assert first.problem_slug != second.problem_slug
    await service.session.close()


async def test_in_session_attempts_exclude_earlier_rows(tmp_path):
    service = await make_service(tmp_path)
    started = datetime.now(UTC)
    interview = InterviewSession(
        problem_slug="pair-sum-indices",
        difficulty="senior",
        time_limit_s=2100,
        started_at=started,
        status="active",
    )
    service.session.add(interview)
    await service.session.flush()
    service.session.add_all(
        [
            Attempt(
                problem_slug="pair-sum-indices",
                mode="submit",
                code="old",
                passed=1,
                total=7,
                status="failed",
                duration_ms=1,
                created_at=started - timedelta(minutes=1),
            ),
            Attempt(
                problem_slug="pair-sum-indices",
                mode="submit",
                code="new",
                passed=7,
                total=7,
                status="passed",
                duration_ms=1,
                created_at=started + timedelta(minutes=1),
            ),
        ]
    )
    await service.session.commit()
    attempts = await service._in_session_attempts(interview)
    assert len(attempts) == 1 and attempts[0]["passed"] == 7
    await service.session.close()


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Verdict: Strong\n\n## What", "strong"),
        ("## Verdict: Needs work", "needs_work"),
        ("Verdict: Solid", "solid"),
        ("no verdict here", "needs_work"),
    ],
)
def test_parse_verdict(text, expected):
    assert parse_verdict(text) == expected


async def test_chat_persists_both_messages(tmp_path):
    service = await make_service(tmp_path, FakeProvider())
    created = await service.create_session("senior")
    chunks = [
        chunk
        async for chunk in service.stream_chat(
            created.id, "My approach is a hash map.", "code"
        )
    ]
    assert "".join(
        str(chunk["text"]) for chunk in chunks if chunk["type"] == "delta"
    ) == "What is your approach?"
    messages = await service.messages(created.id)
    assert [message.role for message in messages] == [
        "assistant",
        "user",
        "assistant",
    ]
    await service.session.close()


async def test_finish_without_provider_writes_a_fact_report(tmp_path):
    service = await make_service(tmp_path)
    created = await service.create_session("senior")
    chunks = [
        chunk async for chunk in service.stream_report(created.id, "code")
    ]
    report = "".join(
        str(chunk["text"]) for chunk in chunks if chunk["type"] == "delta"
    )
    stored = await service.get(created.id)
    assert "Verdict:" in report
    assert stored.status == "finished"
    assert stored.report == report
    assert stored.verdict in {"solid", "needs_work"}
    await service.session.close()


async def test_chat_after_finish_raises_closed(tmp_path):
    service = await make_service(tmp_path)
    created = await service.create_session("senior")
    [chunk async for chunk in service.stream_report(created.id, "code")]
    with pytest.raises(InterviewClosedError):
        [
            chunk
            async for chunk in service.stream_chat(created.id, "again", "code")
        ]
    await service.session.close()
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_interview.py -q`
Expected: FAIL with `ModuleNotFoundError` for `app.services.interview`.

- [ ] **Step 3: Add the interview tables**

In `backend/app/db/models.py`, after `TutorMessage`, add:

```python
class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    problem_slug: Mapped[str] = mapped_column(String(255), index=True)
    difficulty: Mapped[str] = mapped_column(String(16))
    time_limit_s: Mapped[int] = mapped_column(Integer)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow
    )
    finished_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    status: Mapped[str] = mapped_column(
        String(16), default="active", server_default="active"
    )
    report: Mapped[str | None] = mapped_column(Text, nullable=True)
    verdict: Mapped[str | None] = mapped_column(String(16), nullable=True)


class InterviewMessage(Base):
    __tablename__ = "interview_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[int] = mapped_column(Integer, index=True)
    role: Mapped[str] = mapped_column(String(16))
    content: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow
    )
```

- [ ] **Step 4: Implement session lifecycle and the problem payload**

Create `backend/app/services/interview.py`:

```python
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
            pool = [problem for problem in pool if problem.slug != exclude]
        problem = self.rng.choice(pool)
        now = datetime.now(UTC)
        session = InterviewSession(
            problem_slug=problem.slug,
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
```

- [ ] **Step 5: Implement in-session attempts and chat streaming**

Append to `InterviewService`:

```python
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
```

- [ ] **Step 6: Implement report streaming, the fallback, and verdict parsing**

Append to `InterviewService`:

```python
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
            try:
                async for chunk in self.provider.stream(
                    system, [{"role": "user", "content": "Write the report."}]
                ):
                    parts.append(chunk)
                    yield {"type": "delta", "text": chunk}
            except Exception as exc:  # noqa: BLE001 - surface a safe SSE error
                yield {"type": "error", "message": str(exc)}
                return
            report = "".join(parts)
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
```

- [ ] **Step 7: Run the service tests**

Run: `cd backend && .venv/bin/pytest tests/test_interview.py -q`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add backend/app/db/models.py backend/app/services/interview.py backend/tests/test_interview.py
git commit -m "feat: add interview sessions and report service"
```

## Task 4: Interview API

**Files:**
- Create: `backend/app/schemas/interview.py`
- Create: `backend/app/api/interview.py`
- Modify: `backend/app/api/deps.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_api_interview.py`

**Interfaces:**
- Consumes: `InterviewService`, `InterviewSession`, `InterviewMessage`, `get_session`, `get_content`, `get_tutor_provider`.
- Produces:
  - `InterviewProblemOut`, `InterviewMessageOut`, `InterviewSessionOut`, `InterviewSessionSummaryOut`.
  - `InterviewCreateRequest(difficulty: Literal["senior", "senior_plus", "staff"])`, `InterviewChatRequest(message: str, code: str = "")`, `InterviewFinishRequest(code: str = "")`.
  - `get_interview_service(...) -> InterviewService`.
  - Router paths: `POST /api/interview/sessions`, `GET /api/interview/sessions`, `GET /api/interview/sessions/{session_id}`, `POST /api/interview/sessions/{session_id}/chat`, `POST /api/interview/sessions/{session_id}/finish`.

- [ ] **Step 1: Write failing API tests**

Create `backend/tests/test_api_interview.py`:

```python
class FakeProvider:
    async def stream(self, system, messages):
        if "interview report" in system.lower():
            yield "Verdict: Solid\n\n## What went well\nClear approach."
        else:
            yield "What is your approach?"


async def create_session(client, difficulty="senior"):
    response = await client.post(
        "/api/interview/sessions", json={"difficulty": difficulty}
    )
    assert response.status_code == 200
    return response.json()


async def test_create_session_hides_pattern_details(client):
    body = await create_session(client)
    assert body["status"] == "active"
    assert body["messages"][0]["role"] == "assistant"
    assert "pattern" not in body["problem"]
    assert "tags" not in body["problem"]
    assert "reference_code" not in body["problem"]
    assert "time_complexity" not in body["problem"]


async def test_list_and_detail(client):
    created = await create_session(client)
    listed = (await client.get("/api/interview/sessions")).json()
    assert any(item["id"] == created["id"] for item in listed)
    detail = (
        await client.get(f"/api/interview/sessions/{created['id']}")
    ).json()
    assert detail["problem"]["slug"] == created["problem"]["slug"]


async def test_chat_streams_and_persists(app, client):
    created = await create_session(client)
    app.state.tutor_provider = FakeProvider()
    response = await client.post(
        f"/api/interview/sessions/{created['id']}/chat",
        json={"message": "My approach is a hash map.", "code": "x"},
    )
    assert response.status_code == 200
    assert "What is your approach?" in response.text
    detail = (
        await client.get(f"/api/interview/sessions/{created['id']}")
    ).json()
    assert [message["role"] for message in detail["messages"]] == [
        "assistant",
        "user",
        "assistant",
    ]


async def test_finish_persists_and_replays_the_report(client):
    created = await create_session(client)
    response = await client.post(
        f"/api/interview/sessions/{created['id']}/finish",
        json={"code": "x"},
    )
    assert "Verdict:" in response.text
    detail = (
        await client.get(f"/api/interview/sessions/{created['id']}")
    ).json()
    assert detail["status"] == "finished"
    assert detail["report"] and detail["verdict"] in {"solid", "needs_work"}
    replay = await client.post(
        f"/api/interview/sessions/{created['id']}/finish",
        json={"code": "x"},
    )
    assert "Verdict:" in replay.text


async def test_chat_after_finish_conflicts(client):
    created = await create_session(client)
    await client.post(
        f"/api/interview/sessions/{created['id']}/finish",
        json={"code": "x"},
    )
    response = await client.post(
        f"/api/interview/sessions/{created['id']}/chat",
        json={"message": "again", "code": "x"},
    )
    assert response.status_code == 409


async def test_unknown_session_is_404(client):
    assert (
        await client.get("/api/interview/sessions/999")
    ).status_code == 404
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_api_interview.py -q`
Expected: FAIL with 404s or `ModuleNotFoundError` for `app.api.interview`.

- [ ] **Step 3: Add the interview schemas**

Create `backend/app/schemas/interview.py`:

```python
from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.schemas.catalog import ExampleOut, ParameterOut


class InterviewProblemOut(BaseModel):
    slug: str
    title: str
    difficulty: str
    estimated_minutes: int
    function_name: str
    parameters: list[ParameterOut]
    return_type: str
    statement: str
    examples: list[ExampleOut]
    starter_code: str


class InterviewMessageOut(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime


class InterviewSessionOut(BaseModel):
    id: int
    difficulty: str
    time_limit_s: int
    started_at: datetime
    finished_at: datetime | None
    status: str
    problem: InterviewProblemOut
    messages: list[InterviewMessageOut]
    report: str | None
    verdict: str | None


class InterviewSessionSummaryOut(BaseModel):
    id: int
    problem_title: str
    difficulty: str
    status: str
    started_at: datetime
    finished_at: datetime | None
    verdict: str | None


class InterviewCreateRequest(BaseModel):
    difficulty: Literal["senior", "senior_plus", "staff"]


class InterviewChatRequest(BaseModel):
    message: str
    code: str = ""


class InterviewFinishRequest(BaseModel):
    code: str = ""
```

- [ ] **Step 4: Add the service dependency**

In `backend/app/api/deps.py`, import `InterviewService` and add:

```python
def get_interview_service(
    request: Request,
    session: AsyncSession = Depends(get_session),
    content: ContentRegistry = Depends(get_content),
) -> InterviewService:
    return InterviewService(
        session, content, request.app.state.tutor_provider
    )
```

- [ ] **Step 5: Add the router**

Create `backend/app/api/interview.py`:

```python
"""Interview session endpoints."""

import json
from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from app.api.deps import get_interview_service
from app.schemas.interview import (
    InterviewChatRequest,
    InterviewCreateRequest,
    InterviewFinishRequest,
    InterviewMessageOut,
    InterviewProblemOut,
    InterviewSessionOut,
    InterviewSessionSummaryOut,
)
from app.services.interview import InterviewService

router = APIRouter(prefix="/api/interview", tags=["interview"])


def _problem_out(
    service: InterviewService, slug: str
) -> InterviewProblemOut:
    problem = service.content.problem(slug)
    return InterviewProblemOut(**service.problem_payload(problem))


def _session_out(
    service: InterviewService, session, messages
) -> InterviewSessionOut:
    return InterviewSessionOut(
        id=session.id,
        difficulty=session.difficulty,
        time_limit_s=session.time_limit_s,
        started_at=session.started_at,
        finished_at=session.finished_at,
        status=session.status,
        problem=_problem_out(service, session.problem_slug),
        messages=[
            InterviewMessageOut(
                id=row.id,
                role=row.role,
                content=row.content,
                created_at=row.created_at,
            )
            for row in messages
        ],
        report=session.report,
        verdict=session.verdict,
    )


async def _sse(events: AsyncIterator[dict[str, object]]) -> AsyncIterator[str]:
    async for event in events:
        yield f"data: {json.dumps(event)}\n\n"


@router.post("/sessions", response_model=InterviewSessionOut)
async def create_session(
    request: InterviewCreateRequest,
    service: InterviewService = Depends(get_interview_service),
) -> InterviewSessionOut:
    session = await service.create_session(request.difficulty)
    messages = await service.messages(session.id)
    return _session_out(service, session, messages)


@router.get("/sessions", response_model=list[InterviewSessionSummaryOut])
async def list_sessions(
    limit: int = 10,
    service: InterviewService = Depends(get_interview_service),
) -> list[InterviewSessionSummaryOut]:
    rows = await service.recent(limit=limit)
    return [
        InterviewSessionSummaryOut(
            id=row.id,
            problem_title=service.content.problem(row.problem_slug).meta.title,
            difficulty=row.difficulty,
            status=row.status,
            started_at=row.started_at,
            finished_at=row.finished_at,
            verdict=row.verdict,
        )
        for row in rows
    ]
```

```python
@router.get("/sessions/{session_id}", response_model=InterviewSessionOut)
async def session_detail(
    session_id: int,
    service: InterviewService = Depends(get_interview_service),
) -> InterviewSessionOut:
    try:
        session = await service.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="interview not found") from exc
    messages = await service.messages(session_id)
    return _session_out(service, session, messages)


@router.post("/sessions/{session_id}/chat")
async def chat(
    session_id: int,
    request: InterviewChatRequest,
    service: InterviewService = Depends(get_interview_service),
) -> StreamingResponse:
    try:
        session = await service.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="interview not found") from exc
    if session.status != "active":
        raise HTTPException(status_code=409, detail="interview is finished")
    return StreamingResponse(
        _sse(service.stream_chat(session_id, request.message, request.code)),
        media_type="text/event-stream",
    )


@router.post("/sessions/{session_id}/finish")
async def finish(
    session_id: int,
    request: InterviewFinishRequest,
    service: InterviewService = Depends(get_interview_service),
) -> StreamingResponse:
    try:
        await service.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="interview not found") from exc
    return StreamingResponse(
        _sse(service.stream_report(session_id, request.code)),
        media_type="text/event-stream",
    )
```

- [ ] **Step 6: Register the router**

In `backend/app/main.py`, add `interview` to the `from app.api import ...` line and call `app.include_router(interview.router)` after the tutor router.

- [ ] **Step 7: Run the API tests**

Run: `cd backend && .venv/bin/pytest tests/test_api_interview.py tests/test_interview.py -q`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add backend/app/schemas/interview.py backend/app/api/interview.py backend/app/api/deps.py backend/app/main.py backend/tests/test_api_interview.py
git commit -m "feat: expose interview session endpoints"
```

## Task 5: Frontend SSE helper and mentor UI

**Files:**
- Create: `frontend/src/lib/sse.ts`
- Create: `frontend/src/lib/sse.test.ts`
- Modify: `frontend/src/hooks/useTutorStream.ts`
- Modify: `frontend/src/components/TutorPanel.tsx`
- Modify: `frontend/src/components/TutorPanel.test.tsx`
- Modify: `frontend/src/components/ResultsPanel.tsx`
- Modify: `frontend/src/components/ResultsPanel.test.tsx`
- Modify: `frontend/src/pages/Problem.tsx`

**Interfaces:**
- `SseEvent { type: string; text?: string; message?: string; [key: string]: unknown }`.
- `streamSse(path: string, body: unknown, onEvent: (event: SseEvent) => void): Promise<void>`.
- `useTutorStream(problemSlug: string)` returns the existing shape, with `send(message: string, code: string, options?: { mode?: "chat" | "debrief"; attemptId?: number }): Promise<void>`.
- `TutorPanel` props add `debrief?: { attemptId: number; nonce: number } | null`.
- `ResultsPanel` props add `onDebrief?: () => void`.

- [ ] **Step 1: Write the failing frontend tests**

Create `frontend/src/lib/sse.test.ts`:

```ts
import { expect, test, vi } from "vitest";

import { streamSse } from "./sse";

test("streams data events until done", async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode('data: {"type":"delta","text":"a"}\n\n'),
      );
      controller.enqueue(new TextEncoder().encode('data: {"type":"done"}\n\n'));
      controller.close();
    },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(stream, { status: 200 })),
  );
  const events: string[] = [];
  await streamSse("/api/x", { a: 1 }, (event) => events.push(event.type));
  expect(events).toEqual(["delta", "done"]);
});
```

In `frontend/src/components/TutorPanel.test.tsx`, add:

```tsx
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
```

```tsx
test("debrief sends the attempt id and debrief mode", async () => {
  const fetchMock = vi.fn(
    async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode('data: {"type":"done"}\n\n'),
            );
            controller.close();
          },
        }),
        { status: 200 },
      ),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(
    <TutorPanel
      problemSlug="pair-sum-indices"
      code="x"
      enabled
      debrief={{ attemptId: 7, nonce: 1 }}
    />,
  );
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
  expect(body.mode).toBe("debrief");
  expect(body.attempt_id).toBe(7);
});
```

In `frontend/src/components/ResultsPanel.test.tsx`, add `fireEvent` and `vi` imports and:

```tsx
test("offers a debrief when a handler is provided", () => {
  const onDebrief = vi.fn();
  render(
    <ResultsPanel
      status="failed"
      mistakeType={null}
      onClassify={() => {}}
      onDebrief={onDebrief}
      summary={{ total: 1, passed: 0, failed: 1, duration_ms: 1 }}
      cases={[]}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: /debrief with mentor/i }),
  );
  expect(onDebrief).toHaveBeenCalled();
});
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `cd frontend && npm run test -- src/lib/sse.test.ts src/components/TutorPanel.test.tsx src/components/ResultsPanel.test.tsx`
Expected: FAIL because `./sse` and the new props do not exist.

- [ ] **Step 3: Add the SSE helper**

Create `frontend/src/lib/sse.ts`:

```ts
export interface SseEvent {
  type: string;
  text?: string;
  message?: string;
  [key: string]: unknown;
}

export async function streamSse(
  path: string,
  body: unknown,
  onEvent: (event: SseEvent) => void,
): Promise<void> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(
      (await response.text()) || `Request failed with status ${response.status}`,
    );
  }
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Stream returned no body.");
  }
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const dataLine = block
        .split("\n")
        .find((line) => line.startsWith("data:"));
      if (!dataLine) {
        continue;
      }
      const event = JSON.parse(dataLine.slice(5).trim()) as SseEvent;
      onEvent(event);
      if (event.type === "done" || event.type === "error") {
        return;
      }
    }
  }
}
```

- [ ] **Step 4: Use the helper in the mentor hook**

Replace the fetch/reader body in `frontend/src/hooks/useTutorStream.ts` with `streamSse`. Add:

```ts
export interface TutorSendOptions {
  mode?: "chat" | "debrief";
  attemptId?: number;
}
```

Change the signature to `send(message: string, code: string, options: TutorSendOptions = {})` and call:

```ts
      await streamSse(
        "/api/tutor/chat",
        {
          problem_slug: problemSlug,
          message,
          code,
          mode: options.mode ?? "chat",
          attempt_id: options.attemptId ?? null,
        },
        (event) => {
          if (event.type === "delta" && event.text) {
            appendDelta(event.text);
          } else if (event.type === "error") {
            setError(event.message ?? "Tutor error");
          }
        },
      );
```

Keep the existing empty-assistant placeholder and `finally { setStreaming(false); }` behavior.

- [ ] **Step 5: Add quick prompts and the debrief signal to the Mentor panel**

In `frontend/src/components/TutorPanel.tsx`:

- Import `useEffect`.
- Add `debrief?: { attemptId: number; nonce: number } | null` to the props.
- Add the quick prompts:

```tsx
const QUICK_PROMPTS = [
  "Help me understand this problem.",
  "Why does this pattern fit?",
  "Review my approach.",
];
```

- After `useTutorStream`, add:

```tsx
  useEffect(() => {
    if (!enabled || !debrief) {
      return;
    }
    void send("Debrief my last submission.", code, {
      mode: "debrief",
      attemptId: debrief.attemptId,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debrief?.nonce]);
```

- Change both `Tutor` headings to `Mentor`.
- Render the quick prompts above the form:

```tsx
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={streaming}
            onClick={() => void send(prompt, code)}
            className="rounded-full border border-white/10 px-3 py-1 text-xs text-muted hover:border-gold hover:text-gold disabled:opacity-40"
          >
            {prompt}
          </button>
        ))}
      </div>
```

- Update the disabled copy to: `Mentor is not configured. Set OPENCODE_API_KEY or DSA_OPENAI_API_KEY to enable coaching.`

- [ ] **Step 6: Add the debrief button to the results panel**

In `frontend/src/components/ResultsPanel.tsx`:

- Add `onDebrief?: () => void` to the props.
- Render after the summary row:

```tsx
      {onDebrief ? (
        <button
          type="button"
          onClick={onDebrief}
          className="rounded-lg border border-white/15 px-3 py-2 text-sm hover:border-gold hover:text-gold"
        >
          Debrief with mentor
        </button>
      ) : null}
```

- [ ] **Step 7: Wire the debrief signal in the Problem page**

In `frontend/src/pages/Problem.tsx`:

- Add state:

```tsx
  const [debrief, setDebrief] = useState<{
    attemptId: number;
    nonce: number;
  } | null>(null);
```

- Reset it with the other per-slug state in the `[slug]` effect.
- Pass `onDebrief={() => setDebrief({ attemptId: result.attempt_id, nonce: Date.now() })}` to `ResultsPanel`.
- Pass `debrief={debrief}` to `TutorPanel`.

- [ ] **Step 8: Run the frontend tests**

Run: `cd frontend && npm run test -- src/lib/sse.test.ts src/components/TutorPanel.test.tsx src/components/ResultsPanel.test.tsx src/pages/Problem.test.tsx`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add frontend/src/lib/sse.ts frontend/src/lib/sse.test.ts frontend/src/hooks/useTutorStream.ts frontend/src/components/TutorPanel.tsx frontend/src/components/TutorPanel.test.tsx frontend/src/components/ResultsPanel.tsx frontend/src/components/ResultsPanel.test.tsx frontend/src/pages/Problem.tsx
git commit -m "feat: add mentor quick prompts and debrief action"
```

## Task 6: Interview frontend

**Files:**
- Modify: `frontend/src/api/types.ts`
- Modify: `frontend/src/hooks/queries.ts`
- Create: `frontend/src/hooks/useInterviewStream.ts`
- Create: `frontend/src/pages/Interview.tsx`
- Create: `frontend/src/components/InterviewSetup.tsx`
- Create: `frontend/src/components/InterviewWorkspace.tsx`
- Create: `frontend/src/components/InterviewReport.tsx`
- Create: `frontend/src/pages/Interview.test.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/AppShell.tsx`

**Interfaces:**
- Consumes: `streamSse`, `apiGet`, `apiPost`, `useRunProblem`, `CodeEditor`, `RunControls`, `ResultsPanel`, `ProblemStatement`.
- Produces:
  - Types: `InterviewDifficulty`, `InterviewProblem`, `InterviewMessage`, `InterviewSessionSummary`, `InterviewSession`.
  - Hooks: `useInterviewSessions()`, `useInterviewSession(id: number | null)`, `useCreateInterviewSession()`, `useInterviewStream(sessionId: number | null)` returning `{ messages, setMessages, report, setReport, send, finish, streaming, error }`.
  - Components: `InterviewSetup`, `InterviewWorkspace`, `InterviewReport`.
  - Routes: `/interview` and `/interview/:id`; nav link "Interview".

- [ ] **Step 1: Add the types**

In `frontend/src/api/types.ts`:

```ts
export type InterviewDifficulty = "senior" | "senior_plus" | "staff";

export interface InterviewProblem {
  slug: string;
  title: string;
  difficulty: string;
  estimated_minutes: number;
  function_name: string;
  parameters: { name: string; type: string }[];
  return_type: string;
  statement: string;
  examples: { args: unknown[]; expected: unknown }[];
  starter_code: string;
}

export interface InterviewMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface InterviewSessionSummary {
  id: number;
  problem_title: string;
  difficulty: InterviewDifficulty;
  status: string;
  started_at: string;
  finished_at: string | null;
  verdict: string | null;
}

export interface InterviewSession {
  id: number;
  difficulty: InterviewDifficulty;
  time_limit_s: number;
  started_at: string;
  finished_at: string | null;
  status: string;
  problem: InterviewProblem;
  messages: InterviewMessage[];
  report: string | null;
  verdict: string | null;
}
```

- [ ] **Step 2: Add the query hooks**

In `frontend/src/hooks/queries.ts`, import the new types and add:

```ts
export function useInterviewSessions() {
  return useQuery({
    queryKey: ["interview-sessions"],
    queryFn: () =>
      api.apiGet<InterviewSessionSummary[]>("/api/interview/sessions"),
  });
}

export function useInterviewSession(id: number | null) {
  return useQuery({
    queryKey: ["interview-session", id],
    queryFn: () =>
      api.apiGet<InterviewSession>(`/api/interview/sessions/${id}`),
    enabled: id !== null,
  });
}

export function useCreateInterviewSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (difficulty: InterviewDifficulty) =>
      api.apiPost<InterviewSession>("/api/interview/sessions", {
        difficulty,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["interview-sessions"] });
    },
  });
}
```

- [ ] **Step 3: Add the interview stream hook**

Create `frontend/src/hooks/useInterviewStream.ts`:

```ts
import { useState } from "react";

import type { InterviewMessage } from "../api/types";
import { streamSse } from "../lib/sse";

export function useInterviewStream(sessionId: number | null) {
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [report, setReport] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const appendDelta = (text: string) => {
    setMessages((previous) => {
      const next = [...previous];
      const last = next[next.length - 1];
      if (last && last.role === "assistant") {
        next[next.length - 1] = {
          ...last,
          content: last.content + text,
        };
      } else {
        next.push({
          id: Date.now(),
          role: "assistant",
          content: text,
          created_at: new Date().toISOString(),
        });
      }
      return next;
    });
  };

  const send = async (message: string, code: string) => {
    if (sessionId === null) {
      return;
    }
    setError(null);
    setStreaming(true);
    setMessages((previous) => [
      ...previous,
      {
        id: Date.now(),
        role: "user",
        content: message,
        created_at: new Date().toISOString(),
      },
      {
        id: Date.now() + 1,
        role: "assistant",
        content: "",
        created_at: new Date().toISOString(),
      },
    ]);
    try {
      await streamSse(
        `/api/interview/sessions/${sessionId}/chat`,
        { message, code },
        (event) => {
          if (event.type === "delta" && event.text) {
            appendDelta(event.text);
          } else if (event.type === "error") {
            setError(event.message ?? "Interview error");
          }
        },
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Interview failed.");
    } finally {
      setStreaming(false);
    }
  };

  const finish = async (code: string) => {
    if (sessionId === null) {
      return;
    }
    setError(null);
    setStreaming(true);
    setReport("");
    try {
      await streamSse(
        `/api/interview/sessions/${sessionId}/finish`,
        { code },
        (event) => {
          if (event.type === "delta" && event.text) {
            setReport((previous) => previous + event.text);
          } else if (event.type === "error") {
            setError(event.message ?? "Interview error");
          }
        },
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Interview failed.");
    } finally {
      setStreaming(false);
    }
  };

  return {
    messages,
    setMessages,
    report,
    setReport,
    send,
    finish,
    streaming,
    error,
  };
}
```

- [ ] **Step 4: Add the setup and report components**

Create `frontend/src/components/InterviewSetup.tsx`:

```tsx
import { Link } from "react-router-dom";

import type {
  InterviewDifficulty,
  InterviewSessionSummary,
} from "../api/types";

const DIFFICULTIES: {
  id: InterviewDifficulty;
  label: string;
  minutes: number;
}[] = [
  { id: "senior", label: "Senior", minutes: 35 },
  { id: "senior_plus", label: "Senior+", minutes: 45 },
  { id: "staff", label: "Staff", minutes: 60 },
];

interface InterviewSetupProps {
  sessions: InterviewSessionSummary[];
  starting: boolean;
  onStart: (difficulty: InterviewDifficulty) => void;
}

export function InterviewSetup({
  sessions,
  starting,
  onStart,
}: InterviewSetupProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Interview practice</h1>
        <p className="mt-2 text-sm text-muted">
          A random problem, its pattern hidden, hints unavailable. Talk
          through your approach, then code and submit. Finish for a written
          report.
        </p>
      </div>
      <section className="grid gap-4 md:grid-cols-3">
        {DIFFICULTIES.map((difficulty) => (
          <button
            key={difficulty.id}
            type="button"
            disabled={starting}
            onClick={() => onStart(difficulty.id)}
            className="rounded-xl border border-white/10 bg-panel p-4 text-left hover:border-gold disabled:opacity-40"
          >
            <span className="text-lg font-semibold text-gold">
              {difficulty.label}
            </span>
            <span className="mt-1 block text-sm text-muted">
              {difficulty.minutes} minutes
            </span>
          </button>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Recent interviews
        </h2>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted">No interviews yet.</p>
        ) : (
          <ul className="space-y-2">
            {sessions.map((session) => (
              <li key={session.id}>
                <Link
                  to={`/interview/${session.id}`}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-panel px-3 py-2 text-sm hover:border-gold"
                >
                  <span>{session.problem_title}</span>
                  <span className="text-muted">
                    {session.difficulty.replace("_", " ")} · {session.status}
                    {session.verdict
                      ? ` · ${session.verdict.replace("_", " ")}`
                      : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
```

Create `frontend/src/components/InterviewReport.tsx`:

```tsx
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function InterviewReport({ report }: { report: string }) {
  return (
    <section className="rounded-xl border border-white/10 bg-panel p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
        Interview report
      </h2>
      <div className="mt-2 space-y-3 text-sm leading-relaxed text-parchment">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{report}</ReactMarkdown>
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Add the interview workspace**

Create `frontend/src/components/InterviewWorkspace.tsx`:

```tsx
import { useEffect, useState } from "react";

import type { RunResponse } from "../api/types";
import {
  useAddMistake,
  useInterviewSession,
  useRunProblem,
} from "../hooks/queries";
import { useInterviewStream } from "../hooks/useInterviewStream";
import { CodeEditor } from "./CodeEditor";
import { InterviewReport } from "./InterviewReport";
import { ProblemStatement } from "./ProblemStatement";
import { ResultsPanel } from "./ResultsPanel";
import { RunControls } from "./RunControls";

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function InterviewWorkspace({ sessionId }: { sessionId: number }) {
  const query = useInterviewSession(sessionId);
  const stream = useInterviewStream(sessionId);
  const [code, setCode] = useState("");
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<RunResponse | null>(null);
  const [now, setNow] = useState(Date.now());
  const session = query.data;
  const slug = session?.problem.slug ?? "";
  const runProblem = useRunProblem(slug);
  const addMistake = useAddMistake(slug);
  const storageKey = `interview:${sessionId}:code`;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }
    stream.setMessages(session.messages);
    stream.setReport(session.report ?? "");
    let saved = "";
    try {
      saved = window.localStorage.getItem(storageKey) ?? "";
    } catch {
      saved = "";
    }
    setCode(saved || session.problem.starter_code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id]);

  useEffect(() => {
    if (!session) {
      return;
    }
    try {
      window.localStorage.setItem(storageKey, code);
    } catch {
      // Storage is a convenience; ignore private-mode failures.
    }
  }, [code, session, storageKey]);

  if (query.isLoading) {
    return <p className="text-muted">Loading interview…</p>;
  }
  if (query.isError || !session) {
    return <p className="text-rose">This interview could not be loaded.</p>;
  }

  const end =
    new Date(session.started_at).getTime() + session.time_limit_s * 1000;
  const remaining = Math.max(0, Math.floor((end - now) / 1000));
  const expired = remaining === 0;
  const finished = session.status === "finished";
  const report = stream.report || session.report || "";

  const execute = async (mode: "run" | "submit") => {
    if (expired || finished) {
      return;
    }
    const response = await runProblem.mutateAsync({ code, mode });
    setResult(response);
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || stream.streaming) {
      return;
    }
    setDraft("");
    await stream.send(text, code);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{session.problem.title}</h1>
          <p className="text-sm text-muted">
            {session.difficulty.replace("_", " ")} interview
          </p>
        </div>
        <div className="text-right">
          <p
            data-testid="interview-timer"
            className={expired ? "text-rose" : "text-muted"}
          >
            {formatTime(remaining)} left
          </p>
          {expired ? (
            <p className="text-xs text-rose">
              Time is up. Finish for your report.
            </p>
          ) : null}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <ProblemStatement
            statement={session.problem.statement}
            examples={session.problem.examples}
            meta={{
              title: session.problem.title,
              difficulty: session.problem.difficulty,
              estimated_minutes: session.problem.estimated_minutes,
              function_name: session.problem.function_name,
            }}
          />
          <CodeEditor value={code} onChange={setCode} />
          <RunControls
            pending={runProblem.isPending}
            onRun={() => void execute("run")}
            onSubmit={() => void execute("submit")}
          />
          {result ? (
            <ResultsPanel
              status={result.status}
              cases={result.cases}
              summary={result.summary}
              mistakeType={result.mistake_type}
              onClassify={(type) =>
                addMistake.mutate({ attemptId: result.attempt_id, type })
              }
            />
          ) : null}
        </div>
        <div className="space-y-4">
          <section className="rounded-xl border border-white/10 bg-panel p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
              Interviewer
            </h2>
            <div
              aria-live="polite"
              className="mt-2 max-h-72 space-y-2 overflow-y-auto text-sm"
            >
              {stream.messages.map((message) => (
                <p
                  key={message.id}
                  className={
                    message.role === "user" ? "text-parchment" : "text-gold"
                  }
                >
                  {message.content || "…"}
                </p>
              ))}
            </div>
            {stream.error ? (
              <p className="text-sm text-rose">{stream.error}</p>
            ) : null}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
              className="mt-3 flex gap-2"
            >
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                disabled={stream.streaming || finished}
                placeholder="Ask or explain your approach…"
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-ink px-3 py-2 text-sm outline-none focus:border-gold"
              />
              <button
                type="submit"
                disabled={stream.streaming || !draft.trim() || finished}
                className="rounded-lg bg-gold px-3 py-2 text-sm font-semibold text-ink disabled:opacity-40"
              >
                Send
              </button>
            </form>
          </section>
          <button
            type="button"
            disabled={stream.streaming || finished}
            onClick={() => void stream.finish(code)}
            className="rounded-lg bg-emerald px-4 py-2 text-sm font-semibold text-ink disabled:opacity-40"
          >
            Finish interview
          </button>
          {report ? <InterviewReport report={report} /> : null}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Add the page and routes**

Create `frontend/src/pages/Interview.tsx`:

```tsx
import { useNavigate, useParams } from "react-router-dom";

import { InterviewSetup } from "../components/InterviewSetup";
import { InterviewWorkspace } from "../components/InterviewWorkspace";
import {
  useCreateInterviewSession,
  useInterviewSessions,
} from "../hooks/queries";

export function Interview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const sessions = useInterviewSessions();
  const create = useCreateInterviewSession();
  const sessionId = id ? Number(id) : null;

  if (sessionId !== null) {
    return <InterviewWorkspace sessionId={sessionId} />;
  }

  return (
    <InterviewSetup
      sessions={sessions.data ?? []}
      starting={create.isPending}
      onStart={(difficulty) =>
        create.mutate(difficulty, {
          onSuccess: (session) => navigate(`/interview/${session.id}`),
        })
      }
    />
  );
}
```

In `frontend/src/App.tsx`, import `Interview` and add:

```tsx
        <Route path="interview" element={<Interview />} />
        <Route path="interview/:id" element={<Interview />} />
```

In `frontend/src/components/AppShell.tsx`, add after the Quiz link:

```tsx
            <Link to="/interview" className="hover:text-parchment">
              Interview
            </Link>
```

- [ ] **Step 7: Write the interview page tests**

Create `frontend/src/pages/Interview.test.tsx`:

```tsx
import { fireEvent, screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { expect, test, vi } from "vitest";

import * as api from "../api/client";
import type {
  InterviewSession,
  InterviewSessionSummary,
} from "../api/types";
import { renderWithQuery } from "../test/utils";
import { Interview } from "./Interview";

vi.mock("../components/CodeEditor", () => ({
  CodeEditor: ({ value }: { value: string }) => (
    <div data-testid="code-editor-value">{value}</div>
  ),
}));

const SUMMARY: InterviewSessionSummary = {
  id: 1,
  problem_title: "Pair Sum Indices",
  difficulty: "senior",
  status: "active",
  started_at: new Date().toISOString(),
  finished_at: null,
  verdict: null,
};

const SESSION: InterviewSession = {
  id: 1,
  difficulty: "senior",
  time_limit_s: 2100,
  started_at: new Date(Date.now() - 60_000).toISOString(),
  finished_at: null,
  status: "active",
  problem: {
    slug: "pair-sum-indices",
    title: "Pair Sum Indices",
    difficulty: "beginner",
    estimated_minutes: 20,
    function_name: "pair_sum_indices",
    parameters: [],
    return_type: "list[int]",
    statement: "# Pair Sum Indices\nFind two indices.",
    examples: [],
    starter_code:
      "def pair_sum_indices(nums, target):\n    raise NotImplementedError\n",
  },
  messages: [
    {
      id: 1,
      role: "assistant",
      content: "Walk me through your approach.",
      created_at: new Date().toISOString(),
    },
  ],
  report: null,
  verdict: null,
};

function mockApi() {
  vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
    if (path === "/api/interview/sessions") {
      return [SUMMARY];
    }
    if (path === "/api/interview/sessions/1") {
      return SESSION;
    }
    throw new Error(`unexpected path ${path}`);
  });
}

function renderInterview(path: string) {
  return renderWithQuery(
    <Routes>
      <Route path="/interview" element={<Interview />} />
      <Route path="/interview/:id" element={<Interview />} />
    </Routes>,
    path,
  );
}
```

```tsx
test("shows difficulties and recent interviews", async () => {
  mockApi();
  renderInterview("/interview");
  expect(await screen.findByText("Senior")).toBeInTheDocument();
  expect(screen.getByText("Staff")).toBeInTheDocument();
  expect(await screen.findByText("Pair Sum Indices")).toBeInTheDocument();
});

test("renders an active session with a timer and interviewer", async () => {
  mockApi();
  renderInterview("/interview/1");
  expect(await screen.findByText("Pair Sum Indices")).toBeInTheDocument();
  expect(screen.getByTestId("interview-timer")).toHaveTextContent("left");
  expect(
    screen.getByText("Walk me through your approach."),
  ).toBeInTheDocument();
});

test("finish streams and renders the report", async () => {
  mockApi();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(
                new TextEncoder().encode(
                  'data: {"type":"delta","text":"Verdict: Solid\\n\\n## What went well\\nClear."}\n\n',
                ),
              );
              controller.enqueue(
                new TextEncoder().encode('data: {"type":"done"}\n\n'),
              );
              controller.close();
            },
          }),
          { status: 200 },
        ),
    ),
  );
  renderInterview("/interview/1");
  fireEvent.click(
    await screen.findByRole("button", { name: /finish interview/i }),
  );
  expect(await screen.findByText(/Verdict: Solid/)).toBeInTheDocument();
});
```

- [ ] **Step 8: Run the interview tests**

Run: `cd frontend && npm run test -- src/pages/Interview.test.tsx src/lib/sse.test.ts`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add frontend/src/api/types.ts frontend/src/hooks/queries.ts frontend/src/hooks/useInterviewStream.ts frontend/src/pages/Interview.tsx frontend/src/pages/Interview.test.tsx frontend/src/components/InterviewSetup.tsx frontend/src/components/InterviewWorkspace.tsx frontend/src/components/InterviewReport.tsx frontend/src/App.tsx frontend/src/components/AppShell.tsx
git commit -m "feat: add the interview practice page"
```

## Task 7: Documentation and full verification

**Files:**
- Modify: `README.md`
- Modify: `CLAUDE.md`
- Modify: `docs/product-spec.md`

- [ ] **Step 1: Document the provider configuration**

In `README.md`, add a section after "Prerequisites":

```markdown
## LLM configuration

The mentor and interviewer use an OpenAI-compatible endpoint. The default is
OpenCode Go:

```bash
export OPENCODE_API_KEY=...            # or DSA_OPENAI_API_KEY
export DSA_TUTOR_PROVIDER=openai       # the default
export DSA_OPENAI_BASE_URL=https://opencode.ai/inference/go/openai/v1
export DSA_OPENAI_MODEL=deepseek-v4.1-flash
```

Any OpenAI-compatible endpoint works. Remote URLs require an API key; local
URLs (`localhost`, `127.0.0.1`, private IPs, `.local`) work without one.
Set `DSA_TUTOR_PROVIDER=none` to disable all LLM features. Anthropic remains
available with `DSA_TUTOR_PROVIDER=anthropic` and `ANTHROPIC_API_KEY`.
```

Update the feature list to mention the mentor debrief and interview practice,
and note that enabling a provider sends the problem, your code, and revealed
hints to that endpoint.

- [ ] **Step 2: Update the project guidance**

In `CLAUDE.md`:

- Architecture: add `OpenAICompatibleProvider` and the config rule; add
  `app/services/interview.py`, `app/api/interview.py`, and the interview tables;
  add the Interview page.
- Domain rules: interview sessions omit pattern, tags, complexity, hints, and
  reference; in-session attempts are those with `created_at >= started_at`;
  the report verdict is the first `Verdict:` line; interview submissions count
  as normal attempts.
- Note that the mentor shares the tutor endpoint and that the interview has no
  server-side hint lockout.

- [ ] **Step 3: Record the delivered priorities**

In `docs/product-spec.md` §1a, update priorities 3 and 4 to say an initial
version was delivered 2026-12-10: the mentor debrief and the interview lite
mode, with the remaining scope (full eight-dimension evaluation, voice,
analytics) still open.

- [ ] **Step 4: Run the full gate**

Run: `make check`
Expected: ruff and mypy pass, pytest passes, oxlint has only its existing
warnings, tsc passes, vitest passes.

- [ ] **Step 5: Commit**

```bash
git add README.md CLAUDE.md docs/product-spec.md
git commit -m "docs: document the LLM provider, mentor, and interview mode"
```

## Self-Review

**Spec coverage**

- Provider, settings, keyless-local rule, config reporting — Task 1.
- Mentor pattern context, attempt history, debrief mode, stored-code behavior —
  Task 2.
- Mentor quick prompts, debrief button, shared SSE parser — Task 5.
- Interview tables, selection, in-session attempts, chat, report, verdict,
  fallback — Task 3.
- Interview endpoints, schemas, redaction of pattern/tags/complexity — Task 4.
- Interview page, timer, `localStorage` draft, routes, nav — Task 6.
- Docs and final gate — Task 7.
- The design's non-goals (numeric rubric, voice, server-side hint lockout,
  v2 inference) are intentionally not implemented.

**Step scan**

Every step names the file, the exact signature or test assertions, and a
checkable command. Prompt wording and UI copy are left to the builder where the
tests do not depend on them. No step says "handle edge cases" without naming
the case.

**Type consistency**

- `streamSse` is used by both `useTutorStream` and `useInterviewStream`.
- `InterviewSessionOut` matches `InterviewSession` in `types.ts`.
- `InterviewService.problem_payload` keys match `InterviewProblemOut`.
- `parse_verdict` returns `strong`, `solid`, or `needs_work`, matching the
  `verdict` column and the frontend display.
- `build_context`'s new positional `pattern` argument is updated in every test
  call site.

**Review Focus coverage**

1. Remote-without-key and keyless-local — `test_remote_provider_without_a_key_is_disabled`
   and `test_keyless_loopback_provider_is_allowed`.
2. Reasoning filtering — `test_openai_provider_streams_content_and_ignores_reasoning`.
3. Debrief uses submitted code — `test_debrief_uses_the_submitted_code`.
4. Interview hides pattern details — `test_create_session_hides_pattern_details`
   and `test_create_session_uses_the_difficulty_pool_and_time_limit`.
5. Disabled-provider report and SSE errors — `test_finish_without_provider_writes_a_fact_report`
   and the existing `test_provider_failure_emits_sse_error`.

**Proportion**

The plan is longer than the spec because it fixes exact interfaces, test names,
and assertions across two features and two layers. Function bodies are included
only where the algorithm is not determined by the signature and tests; UI
markup is included where the structure is the deliverable.
