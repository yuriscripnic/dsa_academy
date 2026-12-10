# Mentor Debrief and Interview Simulation (Lite) — Design

**Date:** 2026-12-10
**Status:** Approved for planning
**Scope:** Backend provider, mentor chat, a new interview page, persistence, tests, docs

## Intent

This continues priorities 3 and 4 in `docs/product-spec.md` §1a:

- **Mentoring:** the learner wants a conversational mentor that helps them
  *understand* problems — why a pattern fits, what the invariant is, what their
  code is missing — not a hint dispenser or a solution generator.
- **Interview simulation:** the learner wants conversational interview practice,
  starting simple and expanding later.

The existing tutor is the starting point for both. It already streams a Socratic
chat on the problem page, persists messages per problem, respects the hint ladder,
and refuses to reveal the solution before hint level 5. This design grows that
into a mentor and adds a separate, timed interview mode.

The app will call an OpenAI-compatible endpoint. The default is OpenCode Go with
`deepseek-v4.1-flash`, but the base URL, key, model, and extra headers are
configuration, so any compatible endpoint can be substituted.

## Goals

- Add a provider-agnostic OpenAI-compatible streaming provider without removing
  the Anthropic provider.
- Make the problem-page chat a **mentor**: richer context (pattern notes,
  recognition signals, common mistakes, attempt history), one-click openers, and
  a post-submission debrief flow in the same conversation.
- Add an **interview lite** mode: a dedicated `/interview` page, a conversational
  interviewer, a random problem with its pattern hidden, a countdown, hints
  unavailable, normal run/submit, and a written report at the end.
- Persist interview sessions and transcripts so a finished report can be reopened.
- Keep every hidden test input, expected value, and actual value on the server.
- Degrade gracefully when no provider is configured: the mentor is hidden and
  the interview report is generated from deterministic facts.

## Non-goals

- Eight-dimension numeric scoring, hire/no-hire calibration, or a formal rubric.
  The lite report is qualitative and specific.
- Voice interviews, multi-user sessions, or interview analytics beyond a recent
  list.
- Server-side enforcement of the hint lockout. The interview UI never offers
  hints; a local user could still call the hint API directly. This is acceptable
  for a single-user local tool and is documented.
- A standalone, curriculum-level mentor page (approach B in the conversation).
  The problem-page mentor is the starting point.
- OpenAI Responses API support. The provider speaks Chat Completions; the base
  URL is configurable so a different version can be used later.
- Alembic. New tables are created by `metadata.create_all`; no existing table
  changes are required.

## Anti-goals

- The mentor must not become a solution dispenser. The existing rule stands:
  explain concepts and patterns freely, but do not provide a complete solution or
  pasteable code before hint level 5.
- The interview must not become a normal problem page. No hints, no pattern
  label, no reference solution while the session is active.
- No hidden test data in any LLM prompt. Pass/fail counts and visible failure
  names only.
- No hard dependency on OpenCode. A local OpenAI-compatible server (Ollama,
  llama.cpp, vLLM, etc.) must work by changing configuration.

## Constraints

- Local, single-user, bind `127.0.0.1`, no auth.
- Secrets come from the environment and never enter the database, logs, or
  repository.
- The backend stays FastAPI + async SQLAlchemy + SQLite. New tables only.
- The frontend stays React + TypeScript + TanStack Query + CodeMirror. Reuse
  `ProblemStatement`, `CodeEditor`, `RunControls`, and `ResultsPanel`.
- `make check` (ruff, mypy, pytest, oxlint, tsc, vitest) remains the gate.
- The app's Python runner and grading rules are unchanged.

## Approaches considered

### Mentor

- **A. Evolve the existing problem-page chat (chosen).** The panel already owns
  persistence, streaming, hint-level context, and placement next to the editor.
  We add pattern context, attempt history, quick prompts, and a debrief mode.
- **B. A separate mentor page.** More room for curriculum-level conversation,
  but duplicates chat plumbing and splits the context. Deferred; the service and
  prompt work here make it easier later.

### Interview simulation

- **A. A dedicated `/interview` page (chosen).** Separates assessment from
  practice, makes hiding the pattern and locking hints unambiguous, and gives the
  timer and report a home.
- **B. An interview-mode toggle on the problem page.** Less new UI, but mixes
  practice and assessment and complicates hint locking and navigation.

### Provider

- **A. `httpx` with raw SSE parsing (chosen).** `httpx` is already in the dev
  environment, gives full control over headers (`x-opencode-session`) and
  streaming, and avoids adding an SDK-specific optional extra. It moves into the
  runtime dependencies.
- **B. The `openai` SDK via the existing `tutor-openai` extra.** Less parsing
  code, but adds an optional dependency and hides the reasoning-field handling we
  need.

### Interview persistence

- **A. Two tables, `interview_sessions` and `interview_messages` (chosen).**
  Streaming writes each message cleanly and supports reopening a report.
- **B. One row with a JSON transcript.** Fewer tables, but rewrites the whole
  transcript on every turn and makes partial writes awkward.

### Report generation

- **A. Stream the report and persist the final text (chosen).** Consistent with
  chat, responsive, and testable with a fake provider. A deterministic fallback
  covers the disabled-provider case.
- **B. Non-streaming JSON.** Simpler client, but a long report arrives in one
  blocking call and gives no progress.

## Design

### 1. OpenAI-compatible provider

**Settings** (`backend/app/config.py`). Keep the existing `tutor_*` names so
current tests and docs do not churn; their meaning broadens to "LLM features".

- `tutor_provider: Literal["openai", "anthropic", "none"] = "openai"` (default
  changes from `anthropic`).
- `openai_model: str = "deepseek-v4.1-flash"`.
- `openai_base_url: str = "https://opencode.ai/inference/go/openai/v1"`.
- `openai_api_key: SecretStr | None` with aliases `DSA_OPENAI_API_KEY`,
  `OPENCODE_API_KEY`, `OPENAI_API_KEY`.
- `openai_extra_headers: dict[str, str] = {}` (JSON in the environment).
- Keep `tutor_model` as the Anthropic model (`claude-opus-5-5`).
- Keep `tutor_max_context_tokens`.

The provider appends `/chat/completions` to `openai_base_url`. When the host is
`opencode.ai` and no session header is configured, `build_provider` adds
`x-opencode-session: <uuid4>` once per process. Other endpoints receive only the
headers they are configured with.

**Configuration rule.** The provider is active when `tutor_provider` selects it
and either an API key is present or the base URL is a keyless-local host
(loopback, an RFC 1918 private address, or a `.local` name). A remote URL without
a key is disabled, so the default OpenCode endpoint does not appear configured
until a key exists, while Ollama/llama.cpp/vLLM work without a dummy key. `GET
/api/config` reports the configured provider and model, while `tutor_enabled` is
true only when a non-disabled provider was built.

**Implementation** (`backend/app/services/tutor_providers.py`).

- Extend the protocol:
  `stream(system, messages, max_tokens=None) -> AsyncIterator[str]`.
- `OpenAICompatibleProvider` sends:
  `{"model", "messages": [{"role": "system", ...}, *messages], "stream": true,
  "max_tokens": max_tokens or self.max_tokens}`.
- Parses SSE lines beginning `data:`; stops at `[DONE]`; yields
  `choices[0].delta.content`; ignores `reasoning_content` so reasoning tokens
  never reach the UI.
- Uses `httpx.AsyncClient` with connect/read timeouts (10s / 180s) and sends
  `Authorization: Bearer <key>` when a key is configured.
- On non-2xx, reads a bounded body and raises `ProviderError` with the status and
  a short, secret-free message. The service turns it into an SSE `error` event.
- Accepts an optional injected `httpx.AsyncClient` for tests.
- `AnthropicProvider` and `DisabledProvider` gain the `max_tokens` parameter;
  behavior is otherwise unchanged.
- `build_provider` returns the OpenAI provider when configured and credentials
  (or a keyless local base URL) are available, the Anthropic provider when
  selected and credentialed, and `DisabledProvider` otherwise.
- `has_openai_configuration(settings)` checks key/model/base URL for the config
  endpoint.

**`GET /api/config`** reports `tutor_enabled` by checking the built provider, and
reports the active `tutor_provider` and `tutor_model` (the OpenAI model when
that provider is active).

**OpenCode note.** The model metadata at
`https://opencode.ai/zen/go/v1/models` recommends OpenAI Chat Completions at
`https://opencode.ai/inference/go/openai/v1` and names `reasoning_content` as the
reasoning field. That is the default. There is no documented v2 *inference*
API — the v2 surface belongs to OpenCode's separate server-control API. Because
`openai_base_url` is configuration, a v2-compatible endpoint can be used without
code changes if one becomes available.

### 2. Mentor

**Backend context** (`backend/app/services/tutor.py`,
`backend/app/services/tutor_prompts.py`).

- `build_context` additionally receives the `PatternContent` and a short attempt
  history (last 5 attempts: status, passed/total, mode, age; no hidden data).
- `render_system_prompt` adds a `# Pattern` section with the title, notes,
  recognition signals, when to use/avoid, typical complexity, and common
  mistakes, plus `# Recent attempts`.
- The existing guardrails remain. Add mentor framing: explain concepts and
  trade-offs, use the student's code, ask one question at a time.
- **Debrief mode:** `TutorChatRequest` gains
  `mode: Literal["chat", "debrief"] = "chat"` and optional `attempt_id`.
  The service loads that attempt (validating it belongs to the problem) or the
  latest one. In debrief mode the system prompt appends:
  "Write a post-submission debrief: what went well, the most important gap, one
  concrete next step, and one question. Under 200 words. Do not reveal hidden
  tests or the reference solution."
- In debrief mode the service uses the stored `Attempt.code` and result for the
  requested attempt (validated to belong to the problem), not the editor's
  current code, so the debrief analyzes what was actually submitted. The request
  `code` is ignored in debrief mode.
- The user message and assistant reply are persisted exactly as today in
  `tutor_messages`; no schema change.
- If the provider is disabled, the endpoint keeps returning 503; the UI hides the
  mentor. No deterministic mentor fallback (the value is the conversation).

**Frontend** (`frontend/src/components/TutorPanel.tsx`,
`frontend/src/hooks/useTutorStream.ts`, `frontend/src/pages/Problem.tsx`).

- Rename the visible title to **Mentor**; update the disabled copy to mention
  the configured provider.
- Add quick prompts above the input: "Help me understand this problem", "Why
  does this pattern fit?", "Review my approach". They send a normal chat message.
- Add a **Debrief with mentor** button to `ResultsPanel` (new optional
  `onDebrief` prop). It sends "Debrief my last submission." with
  `mode: "debrief"` and the current attempt id. The reply streams into the same
  conversation so the learner can continue asking questions.
- `send(message, code, options?)` gains `{ mode, attemptId }`; the SSE body
  includes them.
- The existing "Chat sends ... to the configured provider" note stays.

### 3. Interview simulation lite

**Data model** (`backend/app/db/models.py`). Two new tables, created by
`create_all`:

```text
interview_sessions
  id              int PK
  problem_slug    str, indexed
  difficulty      str   # senior | senior_plus | staff
  time_limit_s    int
  started_at      datetime
  finished_at     datetime | null
  status          str   # active | finished
  report          text | null
  verdict         str | null  # strong | solid | needs_work

interview_messages
  id              int PK
  session_id      int, indexed
  role            str   # user | assistant
  content         text
  created_at      datetime
```

**Selection.** `InterviewService.create_session(difficulty)`:

- `senior` → problems with `difficulty` in `{beginner, intermediate}`
- `senior_plus` → `{intermediate, advanced}`
- `staff` → `{advanced}`
- If the filtered pool is empty, fall back to all problems.
- Exclude the most recent session's problem when at least two candidates remain.
- Time limits: 35, 45, and 60 minutes.
- Accept an optional `random.Random` in the service for deterministic tests.
- **In-session attempts.** The interviewer prompt and report see only attempts
  for the session's problem with `created_at >= session.started_at`. Attempts
  from ordinary practice or an earlier interview are excluded. This needs no
  schema change.
- Persist the session and a deterministic opening interviewer message: "I'll be
  your interviewer today. Read the problem, then walk me through your approach
  before you code. Ask me any clarifying questions."

**Endpoints** (`backend/app/api/interview.py`):

- `POST /api/interview/sessions` `{difficulty}` → session with an
  interview-safe problem payload. **Omits** pattern, tags, hints, reference,
  time/space complexity; includes slug, title, statement, examples, signature,
  starter code, difficulty, and estimated minutes.
- `GET /api/interview/sessions?limit=10` → recent summaries (id, problem title,
  difficulty, status, started/finished, verdict).
- `GET /api/interview/sessions/{id}` → detail: problem payload, messages, report,
  times, status.
- `POST /api/interview/sessions/{id}/chat` `{message, code}` → SSE stream;
  persists the user message and the final assistant message.
- `POST /api/interview/sessions/{id}/finish` `{code}` → SSE stream of the report;
  persists the final report, `finished_at`, and `status="finished"`. If already
  finished, replay the stored report. If the provider is disabled, stream a
  deterministic fact-based report.
- Unknown session → 404. Chat on a finished session → 409.

**Interviewer prompt.** Built from the problem statement, signature, difficulty,
time limit, elapsed time, final code (bounded), last attempt summary, and the
last 12 transcript messages. Rules:

- Act as a Senior/Staff interviewer; assess and coach.
- Ask clarifying questions; probe the approach before code.
- Do not name the pattern unless the candidate does; ask them to name it.
- Do not provide a complete solution or pasteable code; nudge with questions.
- Ask about complexity, edge cases, and trade-offs.
- One question at a time, under ~120 words.
- Never invent or reveal hidden tests.

**Report prompt.** Markdown sections: Verdict (Strong / Solid / Needs work),
What went well, What to improve, Complexity, Follow-up questions, Next step. It
receives the code, transcript, attempt counts, and time used — never hidden
cases.

**Verdict.** The finish prompt requires the report to open with
`Verdict: Strong|Solid|Needs work`. The service parses that line
(case-insensitive) into the session's `verdict` column and keeps the line in the
report. The deterministic fallback uses `solid` when every case passes and
`needs_work` otherwise; if the model omits the line, the stored verdict is
`needs_work`.

**Timer.** The client counts down from `started_at + time_limit_s`. When it
reaches zero, Run/Submit and the code editor are disabled and a "Finish
interview" action is emphasized; chat and finish remain available. The server
records `finished_at` and computes elapsed for the report; it does not hard-block
submissions (single-user, client-trusted).

**Frontend.**

- Routes: `/interview` (setup + recent sessions) and `/interview/:id` (session).
- New nav link "Interview".
- `InterviewSetup`: difficulty cards with time limits and a recent-sessions list.
- `InterviewWorkspace`: statement, timer, editor, run/submit, interviewer chat,
  and a "Finish interview" action.
- `InterviewReport`: react-markdown rendering of the persisted report.
- Reuse `ProblemStatement`, `CodeEditor`, `RunControls`, `ResultsPanel`; do not
  render `HintLadder`.
- A shared SSE helper (`frontend/src/lib/sse.ts`) parses `data:` events for the
  mentor and interview hooks, removing duplication.
- Interview submissions use the existing run/submit endpoint and therefore count
  as normal attempts (XP and mastery rules unchanged). The report uses the
  attempt counts.
- The in-progress editor draft is saved to `localStorage` under
  `interview:<id>:code` (wrapped in try/catch) and restored on reload. The server
  does not persist code; chat and finish receive the current editor contents.

**Types and hooks.** Add `InterviewDifficulty`, `InterviewProblem`,
`InterviewMessage`, `InterviewSessionSummary`, `InterviewSessionDetail`, and
event types. Add `useCreateInterviewSession`, `useInterviewSessions`,
`useInterviewSession`, and `useInterviewStream` (chat + finish).

### 4. Safety and redaction

- Prompts receive: problem statement, signature, pattern content (mentor only),
  the student's code, revealed hints (mentor only), attempt status/counts, and
  transcript. They never receive hidden test inputs, expected values, actual
  values, or the reference solution unless hint level 5 was already revealed in
  the mentor.
- The interview prompt does not receive the pattern; the report may name it after
  the session ends.
- Provider errors are surfaced without request headers or keys.
- The "Chat sends ... to the configured provider" disclosure remains visible.

### 5. Testing

Backend:

- Provider: request body/headers, SSE parsing, reasoning filtering, `[DONE]`,
  HTTP error mapping, keyless local base URL, Anthropic protocol compatibility.
- Config: defaults, env aliases, `tutor_enabled` for both providers.
- Mentor: pattern context and attempt history in the prompt; debrief addendum;
  `attempt_id` validation; hidden data absent.
- Interview: difficulty mapping and fallback; recent-problem exclusion; session
  payload omits pattern/tags/complexity; chat persistence and streaming; finish
  persists the report; already-finished replay; 404/409; disabled-provider
  fallback.
- Existing tutor, API, and content tests updated for the new defaults.

Frontend:

- Mentor: quick prompts send; debrief button sends debrief mode with the attempt
  id; disabled state.
- Interview: setup → session → timer → chat → run/submit → finish → report;
  hints absent; pattern absent; recent-session reopening.
- SSE helper parsing and error events.

### 6. Documentation

- This design document.
- A plan under `docs/superpowers/plans/`.
- `README.md`: provider configuration (OpenCode Go default, env vars, local
  OpenAI-compatible endpoints), mentor, interview, and the local-only caveats.
- `CLAUDE.md`: new modules, routes, tables, provider settings, and the
  interview/mentor domain rules.
- `docs/product-spec.md` §1a: mark mentoring and interview simulation as initial
  versions delivered after implementation.

## Rollout

1. Provider and settings, with tests.
2. Mentor context, debrief mode, and UI.
3. Interview data model, service, API, and UI.
4. Documentation and `make check`.

Each step is a commit. The user pushes at the end.

## Decisions left to the builder

- Exact prompt wording and quick-prompt labels.
- Report section wording and verdict thresholds (qualitative).
- Time limits (35/45/60 minutes) and difficulty mapping.
- `max_tokens` per call (chat ~1200, report ~1800) and context caps.
- Whether the interview page keeps the mistake picker (default: yes, it reuses
  `ResultsPanel`).
- Whether to show the pattern in the finished report (default: yes).

## Calls made in this design

1. **Mentor is the existing per-problem chat**, enriched, not a new page.
2. **Interview is a dedicated page** with its own session model.
3. **Default provider is OpenAI-compatible OpenCode Go**, with Anthropic kept as
   an option and the base URL configurable.
4. **Interview submissions count as normal attempts** for XP and mastery; hints
   are simply unavailable in the UI.
5. **The lite report is qualitative**, with a deterministic fallback when the
   provider is off.
6. **No server-side hint lockout**; documented as a local single-user choice.
7. **No v2 inference endpoint is assumed.** The recommended v1 Chat Completions
   base URL is the default; a v2-compatible base URL can be configured.
8. **In-session attempts are selected by `created_at >= started_at`**, so prior
   practice and earlier interviews do not leak into the report.
9. **A remote provider needs a key; keyless operation is allowed only for local
   hosts.** `/api/config` reports the configured provider/model with
   `tutor_enabled` reflecting whether it could actually be built.
10. **Debrief analyzes the stored submitted code** for the requested attempt, not
    the editor's current contents.
11. **Verdict is parsed from the report's first line** and stored on the session.
12. **Lite reload persistence is a `localStorage` draft**, not a server column.
