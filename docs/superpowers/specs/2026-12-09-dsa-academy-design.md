# DSA Academy — Vertical Slice Design

**Date:** 2026-12-09
**Status:** Draft for approval
**Owner:** the student (single user)

## 1. Intent and why

DSA Academy is a private, local training environment for one experienced Python developer (roughly 30 years of software engineering experience) preparing for Senior/Staff algorithmic interviews. Conventional courses are repetitive and do not fix the real weakness: recognizing patterns and recalling implementations under pressure on medium problems.

The product is a guided-discovery loop — problem, Socratic questions, progressive hints only when needed, implementation, automated tests, reflection — wrapped in light RPG progression so daily practice stays engaging. It is explicitly **not** a LeetCode clone, and it does not treat the student as a beginner.

This document designs the **first usable release**: a vertical slice covering two pattern branches and the complete daily loop. The wider spec (roguelike runs, boss battles, interview simulation, spaced repetition scheduling, reverse-engineering mode, the full seven-attribute system) is deliberately deferred.

## 2. Goals

- A local app the student can open daily with one command, without accounts or deployment.
- The full learning loop on two patterns: read, reason, reveal hints progressively, implement in Python, run tests, submit, see results, reflect on mistakes.
- Content as data: problems, hints, tests, and reference solutions are files that can be added or edited without touching application code.
- Progress that reflects real learning: XP, level, streak, per-pattern mastery, and a clear distinction between independent mastery and solving with help.
- Optional live tutoring: a Socratic coach that never exceeds the hints already earned.
- A code runner that keeps runaway or crashing submissions out of the API process.
- Everything except live tutoring works offline.

## 3. Non-goals for this release

- Multi-user support, authentication, remote deployment, mobile apps.
- Roguelike runs, boss battles, daily quests, achievements.
- Interview simulation is promoted out of the non-goals; reverse-engineering mode remains deprioritized (see §3a).
- Spaced-repetition scheduling and adaptive difficulty selection (schema hooks only, no engine).
- The full seven RPG attributes (Pattern Recognition, Optimization, Interview Performance, etc.).
- Automated complexity analysis; complexity is authored metadata and self-reflection.
- Problems requiring non-JSON I/O types (linked lists, trees, graphs as nodes).
- A Docker/nsjail runner (the interface is designed for it; the implementation is MVP-only).
- Rich analytics beyond the dashboard.

## 3a. Direction update (2026-12-10)

The product is a personal self-study tool; a production release is undecided.
Current priorities, in order:

1. **Content expansion** — study material and validated reference code for all
   relevant problems, not just the 14-problem MVP slice.
2. **Pattern multiple-choice trainer** — a new questionnaire modality
   alongside the problem workspace, contrasting wrong, brute-force, and
   interview-level choices.
3. **Mentoring** — an ongoing mentoring experience built on the existing
   tutor; scope is open.
4. **Interview simulation** — promoted from non-goal; see the product brief
   §8.

Still not priorities: multi-user/auth, the adaptive difficulty engine,
reverse-engineering mode, analytics, and a containerized runner.

The §20 acceptance criteria remain the gate for the MVP slice, not the
product's scope. Local-only safety and hidden-test confidentiality are
unchanged.

## 4. Anti-goals

The following would count as failure even if the software runs:

- Becoming another problem-grinding site with a skin of gamification.
- Rewarding opening hints or solutions as if they were learning.
- Dark patterns such as streak-loss guilt, artificial scarcity, or loot boxes.
- Childish fantasy styling that gets in the way of reading code.
- Claiming exercises are official LeetCode problems, or shipping unvalidated reference solutions.
- Executing student submissions inside the main application process.
- Locking essential learning behind arbitrary grinding.
- Over-engineering the MVP into microservices or a distributed system.

## 5. Constraints

- Single user, local only: bind to `127.0.0.1`; no auth in this release.
- Backend: Python 3.12+, FastAPI, SQLAlchemy 2.x, SQLite.
- Frontend: React + TypeScript, Vite, CodeMirror 6, Tailwind CSS + shadcn/ui, TanStack Query.
- Package tooling: `uv` for Python, `npm` for the frontend, a root `Makefile` for common tasks.
- Content is authored by us as original exercises; statements must not be copied from proprietary sources and must not claim official status.
- Untrusted code is never executed in the FastAPI process.
- Secrets (API keys) come from the environment and are never written to the database, logs, or repository.
- The core product works with no LLM configured.

## 6. Approaches considered

### 6.1 Where the teaching intelligence lives

- **Runtime LLM only** — generate hints, questions, and feedback live. Richest, but nondeterministic, needs network and a key, costs per session, can leak solutions, and is hard to test.
- **Fully authored** — every hint, question, and follow-up is static content. Deterministic, offline, free, fully curatable, but a large authoring burden and limited adaptivity.
- **Hybrid (chosen)** — authored problems, hint ladders, tests, and scheduling rules form the deterministic core; an optional LLM tutor layer adds free-form Socratic dialogue, code critique, and follow-ups, with authored content as the fallback when no key or network is available.

Why: it keeps daily use reproducible and offline-capable while still allowing the richer coaching that prompted the project. It also keeps the MVP testable.

### 6.2 Stack

- **FastAPI + React/TypeScript SPA (chosen)** — clean API boundary, highest ceiling for the dashboard, skill map, editor, timers, and streaming chat; large UI ecosystem. Cost: two toolchains and a frontend build.
- **FastAPI + Jinja2/HTMX** — one language and no Node build, but live timers, streamed chat, and the skill map become hand-rolled, and the polish ceiling is lower.
- **FastAPI + Svelte SPA** — less boilerplate and excellent reactivity, but a smaller component/UI ecosystem to lean on.

Why: the interface is a core part of the product; React with CodeMirror and a component kit is the lower-risk path to a polished local app.

### 6.3 First release shape

- **Vertical slice (chosen)** — two patterns, 14 problems, the complete loop, XP/level/streak, basic dashboard. Usable daily and proves every layer.
- **Learning engine first** — broad content and hint ladders with minimal UI/gamification. Deeper sooner, but not the product for a long time.
- **Full skeleton** — every engine and screen stubbed. Fast to demo, but risks becoming demo-ware that teaches nothing.

### 6.4 Code execution isolation

- **Separate subprocess with resource limits (chosen for MVP)** — no daemon dependency; contains runaway loops, memory blowups, and crashes; not a hard security boundary against malicious code.
- **Docker or nsjail per submission** — stronger isolation, but adds a runtime dependency and operational complexity for a single local user running their own code.
- **Pyodide in the browser** — no server execution risk, but slower startup, limited packages, and awkward timing/timeout behavior.

Why: the threat model is a trusted single user running their own code, so accidents (infinite loops, huge allocations, exits) are the real risk. The runner is behind a `CodeRunner` interface so a containerized runner can replace it later without touching grading logic.

## 7. Scope of the vertical slice

Included:

- Two pattern branches: **Arrays & Hash Maps** and **Two Pointers**.
- 14 original problems with full metadata, statements, constraints, 5 hints each, visible and hidden test cases, validated reference solutions, and starter code.
- Problem workspace: statement, examples, hint ladder, Python editor, run visible tests, submit all tests, per-case results, runtime, mistake capture.
- Progress: XP, level, current/longest streak, per-problem state, per-pattern mastery, dashboard with continue/recent/weakest.
- SQLite persistence.
- Optional LLM tutor chat with streaming, hint-level guardrails, and graceful degradation when unconfigured.
- Content validation and automated tests.

Excluded: everything in §3.

### 7.1 Starter problem set

All problems use JSON-serializable inputs and outputs. Where multiple answers are valid, the statement defines a deterministic ordering and tests compare with `==`.

| # | Pattern | Slug | Level | Signature | Core idea |
|---:|---|---|---|---|---|
| 1 | arrays-hash-maps | `pair-sum-indices` | beginner | `pair_sum_indices(nums: list[int], target: int) -> list[int]` | hash map of value → index |
| 2 | arrays-hash-maps | `first-unique-char` | beginner | `first_unique_char(s: str) -> int` | frequency pass, then order pass |
| 3 | arrays-hash-maps | `can-construct-ransom-note` | beginner | `can_construct(ransom_note: str, magazine: str) -> bool` | multiset containment |
| 4 | arrays-hash-maps | `group-anagrams` | intermediate | `group_anagrams(words: list[str]) -> list[list[str]]` | canonical key per word |
| 5 | arrays-hash-maps | `longest-consecutive-sequence` | intermediate | `longest_consecutive(nums: list[int]) -> int` | set + only start runs at `n-1` |
| 6 | arrays-hash-maps | `count-subarrays-sum-k` | intermediate | `count_subarrays_sum_k(nums: list[int], k: int) -> int` | prefix-sum counts in a map |
| 7 | arrays-hash-maps | `majority-element` | intermediate | `majority_element(nums: list[int]) -> int` | Boyer–Moore vote (map also acceptable) |
| 8 | arrays-hash-maps | `top-k-frequent` | advanced | `top_k_frequent(nums: list[int], k: int) -> list[int]` | count + heap/bucket; ties by smaller value |
| 9 | two-pointers | `sorted-pair-sum` | beginner | `sorted_pair_sum(nums: list[int], target: int) -> list[int]` | inward pointers on sorted input |
| 10 | two-pointers | `remove-duplicates-sorted` | beginner | `remove_duplicates(nums: list[int]) -> int` | read/write pointers, in-place |
| 11 | two-pointers | `merge-sorted-arrays` | intermediate | `merge_sorted(a: list[int], b: list[int]) -> list[int]` | two reads, one write |
| 12 | two-pointers | `three-sum-zero` | intermediate | `three_sum_zero(nums: list[int]) -> list[list[int]]` | sort + fix one + inward pointers, dedupe |
| 13 | two-pointers | `container-most-water` | advanced | `max_water(heights: list[int]) -> int` | move the shorter wall |
| 14 | two-pointers | `trap-rain-water` | advanced | `trap_rain_water(heights: list[int]) -> int` | two pointers with running maxima |

Difficulty spread: 5 beginner, 6 intermediate, 3 advanced. `remove-duplicates-sorted` uses the in-place prefix check described in §9; it returns the new length and tests verify that the first `length` elements of the mutated argument equal the expected prefix.

## 8. System architecture

```
Browser (React SPA)
    │  JSON over /api, SSE for tutor chat
    ▼
FastAPI application (single process)
    ├── ContentRegistry ── reads + schema-validates YAML/Markdown at startup
    ├── ProgressService ── XP, levels, streaks, mastery, dashboard aggregates
    ├── GradingService ── builds cases and compares results
    │       └── CodeRunner (protocol)
    │               └── SubprocessRunner ── python -I in a temp dir, rlimits, timeout
    ├── TutorService ── context builder + guardrails
    │       └── TutorProvider (protocol)
    │               ├── AnthropicProvider (default)
    │               ├── OpenAICompatibleProvider (optional)
    │               └── DisabledProvider
    └── Persistence ── SQLAlchemy async + SQLite (WAL)
```

Responsibilities:

- **ContentRegistry** is the single source of truth for problems and patterns. It parses content files once at startup, validates schemas, and raises a clear startup error listing every invalid file. It never executes reference solutions at startup (that is a test/CI-time check).
- **ProgressService** owns all domain rules in §11. API handlers do not compute XP, streaks, or mastery themselves.
- **GradingService** turns a submission into a runner request and a graded response. It decides which cases are visible, which details may be returned, and whether XP is due (delegating the calculation to ProgressService).
- **CodeRunner** is an interface (`async run(request) -> RunResult`). `SubprocessRunner` is the only implementation in this release.
- **TutorService** assembles a bounded context, applies the hint-level guardrail, streams the provider response, and persists messages.
- **Persistence** uses async SQLAlchemy sessions over `aiosqlite`. Tables are created with `metadata.create_all` on startup; Alembic is deferred until the schema stabilizes (see §21, item 9).

## 9. Content model

### 9.1 Layout

```
content/
  patterns/
    arrays-hash-maps.yaml
    two-pointers.yaml
  problems/
    arrays-hash-maps/
      pair-sum-indices/
        meta.yaml
        statement.md
        hints.yaml
        tests.yaml
        reference.py
        starter.py
    two-pointers/
      ...
```

`patterns/*.yaml` holds pattern-level learning content: display name, description, recognition signals, when to use / when not to use, typical complexity, common mistakes, and ordering for the skill map.

`meta.yaml` fields:

```yaml
slug: pair-sum-indices
title: Pair Sum Indices
pattern: arrays-hash-maps
difficulty: beginner            # beginner | intermediate | advanced
estimated_minutes: 20
function_name: pair_sum_indices
parameters:
  - name: nums
    type: list[int]
  - name: target
    type: int
return_type: list[int]
time_complexity: O(n)
space_complexity: O(n)
tags: [hash-map, arrays]
```

`statement.md` contains the original description, constraints, and any ordering guarantee. It does not duplicate the examples; visible test cases are rendered as examples.

`hints.yaml` contains levels 1–4 only: directional, pattern recognition, algorithm explanation, pseudocode. Level 5 (complete solution) is `reference.py`, revealed separately. Every hint has a non-empty `text`. Hints are strictly sequential, so no ordering metadata is needed.

`tests.yaml`:

```yaml
cases:
  - name: example-one
    args: [[2, 7, 11, 15], 9]
    expected: [0, 1]
    visible: true
  - name: example-two
    args: [[3, 3], 6]
    expected: [0, 1]
    visible: true
  - name: no-pair-at-edges
    args: [[1, 5, 3, 8], 4]
    expected: []
    visible: false
```

- At least 2 visible and 4 hidden cases per problem.
- `args` and `expected` must be JSON-serializable.
- Optional `check_args_after` for in-place problems. Each entry is `{arg_index, compare, expected}`, where `compare` is `exact` (the whole argument equals `expected`) or `prefix_using_result` (the first `result` elements of the argument equal `expected`). The prefix mode accepts swap-based algorithms that leave an arbitrary tail.
- For `remove-duplicates-sorted`, a case sets `expected: 5` and `check_args_after: [{arg_index: 0, compare: prefix_using_result, expected: [0, 1, 2, 3, 4]}]`.
- Equality is Python `==` on the parsed values. No custom comparator expressions in content.

`reference.py` implements the required function and may define private helpers. Reference solutions must pass every case through the same runner used for submissions, and must rely only on the Python standard library.

`starter.py` is the code shown in the editor initially: the signature, a docstring with the function contract, and `raise NotImplementedError` or `pass`.

### 9.2 Validation

`app.content.schema` defines Pydantic models for pattern, metadata, hints, and tests. Validation checks:

- Slugs are unique and match directory names.
- Every problem references an existing pattern.
- Required metadata is present; complexity strings are non-empty.
- `function_name` is a valid Python identifier; parameter count matches the case arities.
- Hint levels 1–4 exist and are non-empty; `reference.py` and `starter.py` exist.
- Visible/hidden case counts meet minimums.
- Test values serialize to JSON.

Schema validation runs at startup and in pytest. Reference solutions are executed against all cases by `make validate-content` and by the content test; a failure blocks completion of the build.

## 10. Data model

SQLite file: `./data/dsa-academy.db` by default, overridable with `DSA_DB_PATH`. WAL mode, foreign keys on. No user table; this is a single-user database.

| Table | Columns | Notes |
|---|---|---|
| `problem_progress` | `problem_slug` TEXT PK, `first_seen_at`, `first_solved_at`, `last_pass_at`, `last_attempt_at`, `solve_count` INT, `independent_solve_count` INT, `max_hint_level` INT, `best_solve_hint_level` INT NULL, `mastery_state` TEXT | One row per problem touched. `max_hint_level` is ever revealed; `best_solve_hint_level` is the minimum attributed hint level across passing submits; `last_pass_at` bounds the next attempt's hint window. Mastery: `unseen`, `in_progress`, `solved_with_hints`, `mastered`. |
| `attempts` | `id` INT PK, `problem_slug`, `mode` TEXT (`run`/`submit`), `code` TEXT, `passed` INT, `total` INT, `status` TEXT, `max_hint_level_at_submit` INT NULL, `duration_ms` INT, `created_at` | Status: `passed`, `failed`, `error`, `timeout`. Code is capped at 64 KiB. `max_hint_level_at_submit` is the attributed hint level since the previous passing submit. |
| `hint_reveals` | `id` INT PK, `problem_slug`, `level` INT, `created_at` | One row per reveal; level 5 means the reference solution was shown. |
| `mistakes` | `id` INT PK, `problem_slug`, `attempt_id` NULL UNIQUE, `type` TEXT, `source` TEXT (`auto`/`manual`), `note` TEXT, `created_at` | Types come from the fixed list in §11.4. A manual post upserts the row for its attempt. |
| `xp_events` | `id` INT PK, `kind` TEXT, `problem_slug` NULL, `amount` INT, `created_at`, `metadata_json` TEXT | Append-only. Total XP is the sum. |
| `tutor_messages` | `id` INT PK, `problem_slug`, `role` TEXT (`user`/`assistant`), `content` TEXT, `created_at` | System prompts are not stored. |
| `app_meta` | `key` TEXT PK, `value` TEXT | Schema version and local settings. |

Timestamps are stored in UTC ISO-8601. Local dates for streaks are derived using `DSA_TIMEZONE` (default: system timezone).

## 11. Domain rules

### 11.1 Hints

- Levels are revealed strictly in order: to reveal level `n`, the student must have revealed `n-1` (level 1 is always available).
- Level 5 reveals `reference.py` and sets `max_hint_level = 5`.
- Reveals are recorded even if the student does not submit.
- Hint text is never included in the problem-detail response until revealed.

### 11.2 XP

- XP is awarded only on the **first passing `submit`** of a problem. A passing visible-only `run` awards nothing.
- The multiplier uses the hint level **attributed to that submit**: the highest hint level revealed since the previous passing submit, or all hints revealed for the first pass. Hints revealed after a submit never change its award.
- Base award is 100 XP, multiplied by the attributed level:

| Attributed hint level | Multiplier | XP |
|---:|---:|---:|
| 0 (none) | 1.00 | 100 |
| 1 | 0.80 | 80 |
| 2 | 0.60 | 60 |
| 3 | 0.40 | 40 |
| 4 | 0.25 | 25 |
| 5 (solution shown) | 0.00 | 0 |

- Re-solving a problem awards 0 XP but still records the attempt and updates mastery statistics.
- An `xp_events` row is written for every award; `total_xp` is the sum of amounts.

### 11.3 Level

- Level thresholds are quadratic: level `L` begins at `250 × (L-1)²` XP.
- `level = 1 + floor(sqrt(total_xp / 250))`.
- Level 2 at 250 XP, level 3 at 1,000, level 4 at 2,250, level 5 at 4,000.
- The profile response includes total XP, level, XP into the current level, and XP needed for the next level.

### 11.4 Mastery and mistakes

Mastery is per problem and latched to the best solve so far:

- `mastered`: at least one passing `submit` with attributed hint level 0.
- `solved_with_hints`: at least one passing `submit`, but none with attributed level 0.
- `in_progress`: a progress row exists (created by the first hint reveal or attempt) but no passing `submit` has occurred.
- `unseen`: no progress row.

Independence is measured per solve attempt: the attributed hint level is the highest hint level revealed since the previous passing submit (all revealed hints, for the first pass). A passing submit resets that window, so hints revealed afterward count against the next attempt, not the completed one. A later independent re-solve of a `solved_with_hints` problem upgrades it to `mastered` and awards no additional XP. `problem_progress.best_solve_hint_level` keeps the minimum attributed level across passing submits.

A read-only `GET` of a problem does not create a progress row; `first_seen_at` is set by the first hint reveal or attempt (`run`/`submit`). Browsing the library therefore never marks a problem as in progress.

Pattern mastery on the dashboard is the ratio of `mastered` problems to total problems in the pattern, with supporting counts (solved with hints, attempts, average hints).

Mistake types (fixed list): `pattern-recognition`, `algorithm-choice`, `implementation`, `boundary`, `complexity`, `efficiency`, `python-api`, `explanation`, `time-management`.

Automatic classification on a failed `submit`/`run`:

- Process timeout → `efficiency` (flagged as a possible infinite loop).
- Uncaught exception → `implementation`.
- Any visible case failing → `implementation`.
- Only hidden cases failing → `boundary`.
- All passing → no mistake row.

The student can add or change a classification from the fixed list. `POST /api/problems/{slug}/mistakes` upserts by `attempt_id`: a manual classification replaces that attempt's automatic row for display and counts, and `source = manual`. Attempts without a row can receive a manual classification.

### 11.5 Streak

- An **active day** is a local calendar date with at least one attempt (`run` or `submit`), regardless of outcome.
- **Current streak:** consecutive active days ending today; if today is not active, ending yesterday; otherwise 0.
- **Longest streak:** the longest run of consecutive active days in history.
- Both are computed from `attempts`; a small service-level cache is acceptable but not required.

## 12. Code execution

### 12.1 Request flow

`POST /api/problems/{slug}/run` → validate code size and slug → select cases (`visible` or all) → write a temp workspace → run the harness → parse results → persist an attempt → grade and (for submit passes) award XP.

### 12.2 Workspace and harness

For each request, create a fresh temp directory containing:

- `solution.py` — the student's code, unchanged.
- `cases.json` — the selected case inputs and expected values, server-side only; hidden cases are never sent to the client.
- `harness.py` — generated by the application, never from content.

The harness:

1. Imports `solution.py` explicitly by path.
2. For each case, deep-copies `args`, times the call, and compares the result (and each `check_args_after` entry using its `exact` or `prefix_using_result` mode).
3. Catches exceptions per case, recording the exception type and a truncated message.
4. Appends one JSON object per case to `results.jsonl` and flushes after each case, so partial results survive a kill.
5. Writes nothing else to stdout that matters; stdout and stderr are captured separately for display.

### 12.3 Limits and process handling

- Run as `sys.executable -I harness.py` in the temp directory with a minimal environment (`PATH`, `PYTHONHASHSEED=0`, `PYTHONDONTWRITEBYTECODE=1`).
- POSIX resource limits via `preexec_fn`: CPU 4 s, address space 512 MiB, open files 64, file size 1 MiB, core dumps 0.
- Wall-clock timeout 8 s; on expiry, kill the whole process group with `SIGKILL` and return partial results plus a timeout marker.
- Use `start_new_session=True` so the process group can be killed cleanly.
- Cap captured stdout and stderr at 16 KiB each.
- Code size cap: 64 KiB.
- A module-level `asyncio.Semaphore(2)` limits concurrent runs.
- Always remove the temp directory in a `finally` block.

### 12.4 Result contract

Each case result: `name`, `visible`, `passed`, `duration_ms`, `error_type`, `error_message`, and — for visible cases only — `expected` and `actual`. Hidden cases return pass/fail, duration, and error type but not inputs, expected values, or actual values. A top-level summary reports total/passed/failed, status, and wall duration.

The same contract is used when validating reference solutions, so content and grading cannot drift.

### 12.5 Security posture

This runner is a **fault-containment boundary, not a security sandbox**. It prevents runaway loops and resource exhaustion from affecting the API process, but student code runs with the same user, filesystem visibility, and network access as the server. That is acceptable because the only author of submitted code is the local user on their own machine. The README and the in-app note state this plainly. A future `DockerRunner` can implement the same protocol with no changes to grading or API code.

Target platform: Linux (POSIX resource limits). The design does not promise Windows support for the runner.

## 13. Tutor layer

### 13.1 Provider abstraction

`TutorProvider` exposes an async streaming method that yields text deltas. Implementations:

- **AnthropicProvider** (default) — official `anthropic` Python SDK, `AsyncAnthropic`, Messages API with streaming (`client.messages.stream`). Default model: `claude-opus-5-5`; override with `DSA_TUTOR_MODEL`. Omit the `thinking` parameter (adaptive thinking is the default on this model) and set `output_config={"effort": "medium"}`. `max_tokens` is 2048 because replies are deliberately short, Socratic turns. Use the exact model string `claude-opus-5-5` with no date suffix. Pin a current `anthropic` SDK release in `pyproject.toml` and verify these request parameters against the installed SDK when implementing. With `AsyncAnthropic`, stream through `async with client.messages.stream(...) as stream`, consume `stream.text_stream`, and call `await stream.get_final_message()` when the final message is needed.
- **OpenAICompatibleProvider** (optional) — `openai` SDK with `base_url`, enabled by configuration, for local or alternate models.
- **DisabledProvider** — used when no credential/configuration exists; `/api/config` reports tutoring as unavailable.

Configuration (environment, `DSA_` prefix):

- `DSA_TUTOR_PROVIDER` = `anthropic` (default) | `openai` | `none`
- `ANTHROPIC_API_KEY` (or an `ant auth login` profile that the SDK picks up)
- `DSA_TUTOR_MODEL` (default `claude-opus-5-5`)
- `OPENAI_BASE_URL`, `OPENAI_API_KEY`, `DSA_OPENAI_MODEL`
- `DSA_TUTOR_MAX_CONTEXT_TOKENS` (default 6000)

Credentials never enter the database or logs. If the key is missing, the chat panel is disabled with a setup message; everything else works.

### 13.2 Context sent to the model

- Problem title, statement, constraints, and function signature.
- The highest hint level revealed and the text of those hints only.
- The student's current editor code (truncated to a safe size).
- Summary of the last attempt: status, visible failures, hidden pass/fail counts; never hidden inputs or expected outputs.
- The last 12 tutor messages, each truncated.
- Authored time/space complexity. The reference solution is included only when `max_hint_level == 5` — the student has already revealed it — and is excluded otherwise.

### 13.3 System prompt rules (enforced in the prompt)

- You are a Socratic DSA coach for an experienced developer. Never condescend.
- Never provide a complete solution, or code the student can paste, while the highest revealed hint level is below 5.
- Never reveal more than the highest hint level already revealed.
- Ask one meaningful question at a time; keep replies under roughly 150 words.
- Prefer questions that expose the student's reasoning over explanations.
- If the student asks for the answer, redirect to the next hint level and offer to reveal it through the hint ladder.
- Do not invent test inputs or reveal hidden tests.
- At hint level 5, you may explain the reference solution and discuss trade-offs, but still encourage the student to reconstruct it.

### 13.4 Streaming and persistence

- Endpoint returns `text/event-stream`. Events carry JSON: `{"type":"delta","text":"..."}`, then `{"type":"done"}`, or `{"type":"error","message":"..."}`.
- The server persists the user message before calling the provider and the assistant message after the stream completes (or with a partial marker on error).
- `DELETE /api/tutor/{slug}/messages` clears the conversation for a problem.
- On provider failure, return an SSE error event with a short, non-secret message. No client-side retry loop; the SDK's default retries are sufficient.
- Privacy note in the UI: using the tutor sends the problem, revealed hints, code, and recent messages to the configured provider.

## 14. API

Base path `/api`. No auth; the server binds to localhost. Errors use FastAPI's `{"detail": "..."}` shape.

| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/api/health` | — | `{status, version}` |
| GET | `/api/config` | — | `{tutor_enabled, tutor_provider, tutor_model, app_version}` |
| GET | `/api/profile` | — | `{total_xp, level, xp_into_level, xp_for_next, current_streak, longest_streak, solved_count, mastered_count}` |
| GET | `/api/dashboard` | — | profile + patterns + recent attempts + continue target + weakest pattern |
| GET | `/api/patterns` | — | pattern content + per-pattern progress |
| GET | `/api/problems` | optional `?pattern=` | list with progress summary |
| GET | `/api/problems/{slug}` | — | statement, constraints, examples from visible cases, signature, starter code, difficulty, estimated time, revealed hints, progress, mastery |
| POST | `/api/problems/{slug}/hints/{level}` | — | `{level, text}` (level 5 returns the reference solution) |
| POST | `/api/problems/{slug}/run` | `{code, mode: "run"|"submit"}` | case results, summary, xp_awarded, profile, progress |
| POST | `/api/problems/{slug}/mistakes` | `{attempt_id?, type, note?}` (upsert by `attempt_id` when given) | updated mistake row |
| POST | `/api/tutor/chat` | `{problem_slug, message, code}` | SSE stream |
| DELETE | `/api/tutor/{slug}/messages` | — | `204` |

Rules enforced server-side: hint level order, XP calculation, hidden-case redaction, code size, and valid problem slugs. The client never computes XP or mastery.

## 15. Frontend

### 15.1 Routes

- `/` — Dashboard.
- `/patterns` — Skill map with two branches and their problems.
- `/problems/:slug` — Problem workspace.
- Fallback 404 page.

### 15.2 Dashboard

Header: level badge, total XP with a progress bar to the next level, current streak, longest streak. Main area: two pattern cards showing mastery fraction and counts; a "continue" card pointing at the next unsolved or last attempted problem; a recent-activity list (last 10 attempts); a weakest-pattern card based on fewest independent masteries. No charts library in the MVP; CSS bars and numeric cards are enough.

### 15.3 Problem workspace

Desktop: three columns.

1. **Left (statement + hints):** rendered Markdown, constraints, examples, estimated time, difficulty, pattern label, and a sequential hint ladder. Each hint is an expander; the next level is disabled until the previous is revealed. Level 5 is a distinct "reveal reference solution" action with a confirmation.
2. **Center (editor + results):** CodeMirror 6 with Python highlighting and starter code; Run and Submit buttons; an elapsed-time indicator; a results panel with per-case status, runtime, visible expected/actual, hidden pass/fail only, and a mistake classifier on failure.
3. **Right (tutor):** collapsible chat panel. Disabled state explains how to configure a key. Streaming responses render incrementally. A clear-conversation action is available.

Narrow screens stack the columns as tabs or accordions; the editor keeps a usable minimum height.

### 15.4 Visual language

Dark ink/slate surface, warm parchment text, gold/amber progression accents, emerald success and rose failure. A single sans-serif for UI, a monospace for code, and restrained display type for headings. shadcn/ui primitives with custom tokens; no cartoon illustrations or childish iconography. Contrast meets WCAG AA for text; focus states are visible; animations respect `prefers-reduced-motion`.

### 15.5 State and data

TanStack Query for server state; React Router for navigation; local component state for editor content, hint expansion, and timer. No global store. API types generated from the FastAPI OpenAPI schema with `openapi-typescript` (`npm run api:types`), committed to the repo so type checks run without a live backend.

## 16. Repository layout and tooling

```
.
├── README.md
├── CLAUDE.md
├── Makefile
├── content/
├── backend/
│   ├── pyproject.toml
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── api/            # routers
│   │   ├── content/        # registry + Pydantic schemas
│   │   ├── core/           # xp, levels, streaks, mastery
│   │   ├── db/             # models, session
│   │   ├── services/       # grading, runner, tutor, progress, dashboard
│   │   └── schemas/        # request/response models
│   └── tests/
├── frontend/
│   ├── package.json
│   ├── src/
│   │   ├── api/            # client + generated types
│   │   ├── components/
│   │   ├── pages/
│   │   └── lib/
│   └── ...
├── data/                   # gitignored: SQLite database
└── docs/superpowers/specs/
```

Tooling choices:

- Backend dependencies: `fastapi`, `uvicorn[standard]`, `pydantic-settings`, `sqlalchemy[asyncio]`, `aiosqlite`, `pyyaml`, `anthropic`; optional extra `openai`. Dev: `pytest`, `pytest-asyncio`, `httpx`, `ruff`, `mypy`.
- Frontend: Vite, React, TypeScript, Tailwind CSS, shadcn/ui, `@uiw/react-codemirror` + `@codemirror/lang-python`, TanStack Query, React Router, `react-markdown` + `remark-gfm`. Dev: Vitest, Testing Library, ESLint, Prettier.
- Load environment from `.env` via pydantic-settings; ship `.env.example` with names and no values.
- Serve the built frontend from FastAPI in local "packaged" mode; use the Vite dev proxy for `/api` during development.

### 16.1 Commands (to be implemented with the scaffold)

```bash
# Backend
cd backend && uv sync
uv run uvicorn app.main:app --reload --port 8000
uv run pytest
uv run pytest tests/test_runner.py::test_timeout     # single test
uv run ruff check .
uv run ruff format --check .
uv run mypy app

# Content
uv run python -m app.content.validate
uv run pytest tests/test_content.py

# Frontend
cd frontend && npm install
npm run dev
npm run build
npm run test
npm run lint
npm run typecheck
npm run api:types

# Root
make install          # uv sync + npm install
make dev-backend
make dev-frontend
make validate-content
make test
make check            # ruff + mypy + pytest + eslint + tsc + vitest
```

These commands do not exist yet; they describe the tooling contract the scaffold must satisfy.

## 17. Testing and quality

Backend:

- Unit tests for XP (all hint multipliers, first-pass-only rule, hints after a pass do not change the award), level thresholds, streak edge cases (timezone, today inactive, gaps), and mastery transitions (hinted pass followed by an independent re-solve upgrades; later hints do not demote).
- Content test: every problem passes schema validation and every reference solution passes all cases through the real runner.
- Runner tests: success, wrong answer, exception, timeout/infinite loop, stdout flood, large allocation, partial results on kill, temp-dir cleanup, and both in-place comparison modes.
- API tests with a temp SQLite database and `httpx.AsyncClient`: hint gating, hidden redaction, XP award, re-solve zero XP, mistake auto-classification, tutor disabled behavior.
- Tutor tests with a fake provider: context assembly, hint-level guardrail in the system prompt, SSE event sequence, persistence, error event.

Frontend:

- Vitest + Testing Library for hint ladder gating, results rendering (hidden redaction), XP bar, mistake picker, tutor disabled state.
- MSW for API fixtures where useful.
- TypeScript strict mode; ESLint with the React rules; Prettier.

`make check` is the single quality gate. CI is out of scope for a local-only project, but the same command must be runnable anywhere.

## 18. Build order

1. **Scaffold and health** — monorepo layout, uv/npm, FastAPI health endpoint, Vite shell, Makefile, lint/type/test harness, `.env.example`, `.gitignore`.
2. **Content schema and registry** — Pydantic models, loader, validation command; author 2–3 problems to prove the schema.
3. **Execution** — `CodeRunner` protocol, `SubprocessRunner`, harness, result contract, runner tests.
4. **Grading and persistence** — DB models, async session, attempts, content validation through the runner.
5. **Domain rules** — XP, levels, mastery, streak, mistake classification, profile/dashboard endpoints and tests.
6. **Frontend shell and dashboard** — routing, layout, design tokens, profile/dashboard/pattern views.
7. **Problem workspace** — statement, examples, hint ladder, CodeMirror, run/submit, results, mistake UI, hint gating API.
8. **Tutor** — provider abstraction, Anthropic streaming, prompt builder, guardrails, SSE, chat UI, disabled state.
9. **Author remaining content** — complete 14 problems with hints, tests, references; run validation.
10. **Polish and acceptance** — accessibility pass, error/loading/empty states, README run instructions, execute the acceptance checklist.

Each step should leave the app runnable and the test suite green.

## 19. Risks and mitigations

- **Content authoring is the long pole.** Fourteen problems with five hints, validated tests, and reference solutions is more work than the application code. Mitigation: lock the schema first, author 2–3 problems to prove the loop, then batch the rest; `make validate-content` gates every reference solution.
- **The runner is not a security sandbox.** It contains accidents, not adversaries. Mitigation: the threat model is a single trusted user on their own machine; bind to localhost; keep the `CodeRunner` interface so Docker/nsjail can replace it; state the limitation in the README and in the app.
- **The tutor can leak solutions or hallucinate.** Mitigation: authored hints remain the source of truth; the prompt receives only revealed hints and never hidden tests; the reference solution enters context only after level 5 is revealed; no key means the core still works.
- **API drift in the tutor layer.** Anthropic models and request shapes change. Mitigation: pin a current `anthropic` SDK, use the exact `claude-opus-5-5` model string, verify parameters at implementation time, and keep the provider behind an interface.
- **Scope creep from the larger spec.** Roguelike, interview simulation, and spaced repetition are attractive and can consume the slice. Mitigation: §3 non-goals and §20 acceptance criteria are the gate; new modes get their own design.
- **SQLite schema evolution.** `create_all` has no migrations, so early schema changes may require resetting local data. Mitigation: adopt Alembic before the adaptive-learning milestone; keep the database file disposable during the slice.
- **Execution nondeterminism and timeouts.** Student code can loop, flood output, or exit the interpreter. Mitigation: JSONL results flushed per case, process-group kill, output caps, and runner tests for each failure mode.
- **Frontend polish can absorb unbounded time.** Mitigation: component kit, three fixed screens, no chart library, and a visual pass only after the loop works end to end.

## 20. Acceptance criteria

1. `make install` and `make dev-backend` + `make dev-frontend` bring up the app at `http://localhost:5173` with the API on `127.0.0.1:8000`.
2. The dashboard shows level, XP, current/longest streak, both patterns, continue target, recent activity, and weakest pattern.
3. Both pattern branches and all 14 problems are browsable; problem detail shows statement, constraints, examples, signature, difficulty, and estimated time.
4. Hints reveal strictly in order; level 5 requires confirmation and reveals the reference; unrevealed hints are never sent to the client.
5. Run executes visible cases; Submit executes all cases; hidden cases never return inputs, expected values, or actual values.
6. An infinite-loop submission is killed within roughly 10 seconds and reported as a timeout without harming the API process.
7. First independent passing submission awards 100 XP; hints attributed to that submit reduce the award per §11.2; a re-solve awards 0; a later hint does not change a past award; an independent re-solve upgrades mastery; ordering and totals are correct in the database and dashboard.
8. A failed submission is auto-classified into the fixed mistake taxonomy and can be manually corrected.
9. With no tutor configuration, the chat panel is disabled with a clear message and the rest of the app is fully usable offline.
10. With a valid Anthropic credential, the tutor streams Socratic replies, respects the revealed hint level, refuses to dump a solution before level 5, and persists the conversation.
11. `make validate-content` proves every reference solution passes every case through the production runner.
12. `make check` passes: ruff, mypy, pytest, ESLint, `tsc --noEmit`, and Vitest.
13. No submission is executed inside the FastAPI process; temp directories are cleaned up; secrets are absent from the database, logs, and repository.

## 21. Calls made in this design

These are the implementer's decisions, not the user's words; they are listed so they can be checked or overruled.

1. **Starter set** of 14 problems across Arrays & Hash Maps and Two Pointers, with the signatures in §7.1.
2. **Tutor default model** `claude-opus-5-5` (current API default), effort `medium`, `max_tokens` 2048, configurable; OpenAI-compatible provider optional.
3. **XP multipliers and level curve** in §11.2–11.3; constants live in one module so they are tunable.
4. **Streak rule** based on any attempt, with a configurable timezone.
5. **Automatic mistake classification** rules in §11.4.
6. **Subprocess runner** with POSIX rlimits, no Docker in this release, behind a `CodeRunner` interface.
7. **JSON-serializable I/O only**; in-place problems supported through `check_args_after`.
8. **Hint content split**: levels 1–4 in `hints.yaml`, level 5 served from `reference.py`.
9. **`create_all` instead of Alembic** for the MVP; adopt Alembic before the adaptive-learning milestone.
10. **Async SQLAlchemy + aiosqlite**, because the runner and tutor are async.
11. **npm + uv + Makefile**; generated API types committed.
12. **SQLite path** `./data/dsa-academy.db`, overridable by `DSA_DB_PATH`.
13. **No auth, bind localhost only**; the app is not safe to expose to a network.
14. **Tutor messages persisted** per problem, with a clear action.
15. **No charts library**; dashboard bars and cards only.
16. **Mastery is best-solve-ever with per-attempt attribution**: a passing submit is independent when no hint was revealed since the previous pass; hints revealed after a pass count against the next attempt; XP uses the first pass's attributed level.
17. **In-place checks** support `exact` and `prefix_using_result` comparison modes; no custom comparator code lives in content.
18. **Progress rows** are created only by hint reveals or attempts; read-only GETs have no side effects.
19. **Mistake corrections** upsert by `attempt_id`, with the manual classification replacing the automatic one.
20. **Level-5 tutor context** includes the reference solution only after it has been revealed.

## 22. What is left to the builder

- Author the exact statements, constraint wording, examples, hints, and reference implementations for the 14 problems, within the schemas and counts here.
- Choose component-level composition and the visual details of the dashboard and workspace within the design language.
- Refine the tutor prompt wording while preserving the guardrails.
- Decide error, loading, and empty-state copy.
- Choose test fixtures and fakes; keep the content test running through the production runner.
- Add logging and developer diagnostics; do not log secrets or full student code by default.
- Optionally add a spare `analytics` screen later; it is not required for acceptance.
