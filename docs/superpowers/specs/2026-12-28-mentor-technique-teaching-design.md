# Mentor Technique Teaching — Design

Date: 2026-12-28
Status: Draft for approval

## Why

The problem mentor and Playground stage coach are currently rigid: Socratic-only,
~150-word replies, "prefer questions over explanations", and an append-to-hints
refusal when asked directly. The student wants more explanation, plain language,
no word cap, and — especially — to be taught code techniques beyond the six
authored pattern families (for example prefix sums and Boyer–Moore majority vote
in O(1) space), with a full explanation when the technique is new to them.

## Goals

- Both mentors (problem mentor and Playground stage coach) explain concepts in
  plain, easy-to-understand language with concrete examples.
- Drop the ~150-word reply cap; replies are as long as the explanation needs.
- Mentors proactively name and explain relevant code techniques from a curated
  catalog, including techniques outside the problem's authored pattern family.
- A student who says "I don't know that technique" gets a from-scratch
  explanation with an example and a short code sketch.
- Keep the existing safety and game-rule boundaries: hint ladder, reference only
  at hint level 5, hidden tests never revealed.

## Non-goals

- No new API endpoints, database tables, or UI pages for browsing techniques.
- No changes to the Interview flow.
- No changes to XP, mastery, hints, attempts, or content grading.
- No changes to the six pattern families or problem/stage content.

## Anti-goals

- Weakening hint-level gating or hidden-test redaction.
- Letting a mentor paste a complete working solution to the current problem or
  stage before hint level 5.
- Letting the technique catalog crowd out the problem statement, revealed hints,
  or code in the bounded context.

## Approaches considered

1. **Authored technique catalog in `content/techniques/*.yaml`** (chosen) —
   curated, validated content, injected into both mentors.
2. Hard-coded catalog appended to `tutor_prompts.py` — faster, but unvalidated
   and awkward to grow or test.
3. Prompt-only reliance on model knowledge — cheapest, but inconsistent and
   unverifiable.

## Design

### Content and schema

- New directory `content/techniques/`, one YAML file per technique
  (`<slug>.yaml`).
- New Pydantic model `Technique` in `backend/app/content/schema.py`:
  - `slug` (must match filename), `name`, `aliases: list[str]`
  - `summary` (one line)
  - `when_to_use: list[str]` (recognition signals)
  - `explanation` (plain-language intuition + small concrete example)
  - `example_code` (short focused Python sketch of the general technique)
  - `complexity` (time/space trade-off)
  - `pitfalls: list[str]`
  - `patterns: list[str]` (problem pattern slugs where it is relevant)
  - `projects: list[str]` (Playground project slugs where it is relevant)
  - `order: int`
- `ContentBundle` gains `techniques: dict[str, Technique]`; `load_content` loads
  and validates the catalog: unique slugs, slug matches filename, required
  fields non-empty, `patterns` reference known pattern slugs, `example_code`
  parses as valid Python. `projects` references are checked against the
  Playground registry at startup (and in content-reference tests).
- Seed catalog: roughly 18 original, accurate entries covering common DSA
  technique idioms, including prefix sums, difference arrays, Boyer–Moore
  majority vote (O(n) time, O(1) space), frequency counting with a hash map,
  in-place write pointer, fast & slow pointers, binary search on the answer,
  monotonic deque, min/max heap for top-k, counting/bucket sort, iterative DFS,
  BFS level order, union–find, topological sort, memoized recursion, backtracking
  template, interval scheduling, Dijkstra with a lazy heap. Each entry is mapped
  to relevant pattern slugs and/or Playground projects.

### Prompt changes (`backend/app/services/tutor_prompts.py`)

- Rewrite `SYSTEM_GUARDRAILS` and `PLAYGROUND_GUARDRAILS`:
  - Explanatory by default: answer the student's question fully; Socratic
    questioning is a tool, not the only mode.
  - Plain language: short sentences, define jargon on first use, concrete
    examples; never condescending.
  - Remove the ~150-word limit; structure longer explanations with short
    headings/bullets where useful.
  - Proactively surface relevant techniques: name the technique, explain the
    core idea simply, say when it applies and its complexity, and ask whether
    the student knows it; if not, explain it from scratch with an example.
  - Allow short illustrative snippets of a general technique (from the catalog
    or equivalent) at any hint level. Still forbid a complete or pasteable
    working solution to the current problem/stage below hint level 5, and still
    forbid paraphrasing unrevealed hints or walking through the current
    problem's solution steps.
  - Keep: never reveal beyond the highest revealed hint level; never invent or
    reveal hidden tests; reference solution only at level 5; at most one
    question at a time (but explanation comes first when asked).
- Add a technique section to both rendered system prompts:
  - Full entries for techniques matching the problem's pattern (problem mentor)
    or the project slug (Playground coach).
  - A compact index (name + one-line summary) of the remaining techniques so the
    mentor can point the student to other useful techniques on request.
  - Render techniques after the problem/pattern (or stage) details and before
    the student's code, so the existing context-length truncation never drops
    them.
- Keep the existing context budget and truncation behavior; catalog entries are
  compact and the full relevant set is small.

### Wiring

- `TutorService` / `build_context` receives the technique catalog and selects by
  `problem.meta.pattern`.
- `PlaygroundTutorService` / `build_playground_context` receives the catalog and
  selects by `project.meta.slug`.
- No frontend changes required beyond updating the tutor privacy note wording to
  mention technique notes sent to the provider.

### Tests

- Content tests: catalog loads; prefix sums and Boyer–Moore are present; slugs
  unique and match filenames; pattern and project references are valid;
  `example_code` parses.
- Problem mentor tests: relevant technique entries appear in the system prompt;
  the compact index of other techniques appears; updated guardrail wording is
  present (plain language, explanatory, no word cap); reference stays hidden
  below level 5 and hidden tests never appear.
- Playground coach tests: project-relevant technique entries appear in the
  system prompt; hidden data and reference gating unchanged.
- Existing tutor tests that assert the old 150-word/one-question wording are
  updated.
