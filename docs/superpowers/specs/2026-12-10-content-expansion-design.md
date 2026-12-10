# Content Expansion — Design

**Date:** 2026-12-10
**Status:** Implemented 2026-12-10
**Scope:** Project (three new patterns, 18 problems, card-level pattern notes)

## Intent

The app currently covers two patterns and 14 problems. The learner's stated
weakness is recognizing patterns and recalling implementations under pressure.
Content expansion (priority 1) adds the three highest-yield patterns that build
on the existing foundation, each with six authored problems, and puts short
"in use" notes on the pattern cards. The authored reference solutions are also
the study code that the future pattern quiz (priority 2) will use as
interview-level options.

## Goals

- Add three patterns: Sliding Window, Binary Search, Stack & Monotonic Stack.
- Author six problems per pattern (18 total), each with the full content
  bundle and a reference that passes the production runner.
- Add `notes` to pattern content and show them on pattern cards.
- Keep every problem original, deterministic, and JSON-serializable.
- Ensure each reference is a self-contained function so a future quiz can
  embed it as the interview-level choice.

## Non-goals

- Pattern detail pages (planned later).
- Authoring or serving the pattern quiz (priority 2); only the study-code
  artifacts are prepared. Delivered separately on 2026-12-10 — see
  `2026-12-10-pattern-quiz-design.md`.
- Mentoring and interview simulation (priorities 3 and 4).
- Changes to XP, hints, mastery, the runner, the tutor, or the database schema.
- Multi-user/auth, adaptive difficulty, reverse-engineering, analytics, or a
  containerized runner.

## Chosen Scope

Option B: 3 patterns × 6 problems = 18 new problems, plus pattern notes at
card level. The existing 14 problems and their bundles are unchanged except
that their pattern YAML gains notes.

Difficulty per new pattern: Sliding Window and Stack & Monotonic Stack have 2
beginner, 3 intermediate, 1 advanced; Binary Search has 1 beginner, 3
intermediate, 2 advanced, following its problem list below. Totals after this
work: 5 patterns, 32 problems (5 beginner, 9 intermediate, 4 advanced added;
32 overall).

## Pattern Card Notes

Add `notes: list[str]` to:

- `PatternContent` (`backend/app/content/schema.py`)
- `PatternOut` and its mapping (`backend/app/schemas/catalog.py`,
  `backend/app/api/catalog.py`)
- `PatternSummary` (`frontend/src/api/types.ts`)
- `PatternCard` (`frontend/src/components/PatternCard.tsx`), rendered as a
  compact bullet list under the description.

Each pattern gets three notes. Proposed notes:

**Arrays & Hash Maps**
- Scan once; store what you have already seen.
- Use a map for membership, counts, or first-seen index.
- Sorted input with O(1) space points to two pointers instead.

**Two Pointers**
- Sorted or monotone order lets you discard candidates.
- Move only the pointer that can improve the answer.
- In-place compaction uses a read pointer and a write pointer.

**Sliding Window**
- The answer is a contiguous subarray or substring.
- Grow the right edge, then shrink the left until the window is valid.
- Validity must be monotone under shrinking for this to work.

**Binary Search**
- Sorted data, or a monotone predicate over an answer range.
- You can search an answer space, not only an array index.
- State the invariant before writing the loop bounds.

**Stack & Monotonic Stack**
- Nesting, matching, or "next greater/smaller" relationships.
- Push unresolved items; pop when the current item resolves them.
- A monotonic stack keeps candidates ordered in O(n) total work.

Existing pattern fields, mastery counts, and ordering stay unchanged. Pattern
order: Arrays & Hash Maps (1), Two Pointers (2), Sliding Window (3), Binary
Search (4), Stack & Monotonic Stack (5).

## Problem Set

All signatures are JSON-serializable. Statements define ordering and tie-breaks
so tests can compare with `==`.

### Sliding Window (`sliding-window`)

- `max-sum-fixed-window` — Maximum Sum of a Fixed Window — beginner —
  `max_sum(nums: list[int], k: int) -> int` — sum each fixed-size window.
- `minimum-size-subarray-sum` — Smallest Subarray with Sum at Least Target —
  beginner — `min_subarray_len(nums: list[int], target: int) -> int` — positive
  integers; shrink while the sum is large enough; 0 when impossible.
- `longest-unique-substring` — Longest Substring Without Repeating Characters —
  intermediate — `longest_unique_substring(s: str) -> int` — shrink past the
  last occurrence of a repeat.
- `longest-repeating-char-replacement` — Longest Substring After K
  Replacements — intermediate — `character_replacement(s: str, k: int) -> int`
  — window length minus the highest frequency stays ≤ k.
- `permutation-in-string` — Permutation in String — intermediate —
  `check_inclusion(s1: str, s2: str) -> bool` — fixed-size window with character
  counts.
- `minimum-window-substring` — Minimum Window Substring — advanced —
  `min_window(s: str, t: str) -> str` — smallest window covering t; leftmost on
  ties; empty string when impossible.

### Binary Search (`binary-search`)

- `binary-search-index` — Binary Search — beginner —
  `binary_search(nums: list[int], target: int) -> int` — return the index or -1.
- `first-last-position` — First and Last Position — intermediate —
  `search_range(nums: list[int], target: int) -> list[int]` — two boundary
  searches; `[-1, -1]` when absent.
- `search-rotated-array` — Search in Rotated Sorted Array — intermediate —
  `search_rotated(nums: list[int], target: int) -> int` — decide which half is
  sorted at each step.
- `find-min-rotated` — Minimum in Rotated Sorted Array — intermediate —
  `find_min_rotated(nums: list[int]) -> int` — compare the middle with the right
  edge.
- `minimum-rate-to-finish` — Minimum Eating Rate — advanced —
  `min_eating_rate(piles: list[int], h: int) -> int` — binary search the rate
  with a feasibility check.
- `median-two-sorted` — Median of Two Sorted Arrays — advanced —
  `median_sorted_arrays(a: list[int], b: list[int]) -> float` — partition the
  smaller array; halves are exact binary floats.

### Stack & Monotonic Stack (`stack-monotonic`)

- `valid-parentheses` — Valid Parentheses — beginner — `is_valid(s: str) ->
  bool` — push openers, match closers.
- `next-greater-element` — Next Greater Element — beginner —
  `next_greater(nums: list[int]) -> list[int]` — right-to-left monotonic stack;
  -1 when none.
- `eval-rpn` — Evaluate Reverse Polish Notation — intermediate —
  `eval_rpn(tokens: list[str]) -> int` — operand stack; division truncates
  toward zero.
- `daily-temperatures` — Daily Temperatures — intermediate —
  `daily_temperatures(temps: list[int]) -> list[int]` — decreasing monotonic
  stack; 0 when no warmer day.
- `decode-string` — Decode String — intermediate — `decode_string(s: str) ->
  str` — stack of repeat counts and partial strings; k ≥ 1, bounded output.
- `largest-rectangle-histogram` — Largest Rectangle in Histogram — advanced —
  `largest_rectangle(heights: list[int]) -> int` — increasing monotonic stack
  with a sentinel.

## Per-problem deliverables

Every new problem directory contains the existing bundle:

```text
meta.yaml       # slug, title, pattern, difficulty, minutes, signature,
                # complexity, tags
statement.md    # original description, constraints, examples
hints.yaml      # levels 1-4: direction, structure, algorithm, pseudocode
tests.yaml      # >=2 visible and >=4 hidden cases
reference.py    # validated reference solution
starter.py      # editor starting point
```

Content rules:

- Original statements only; never claim official LeetCode status.
- Outputs are deterministic; the statement defines tie-breaks.
- Inputs and outputs are JSON-serializable; in-place problems use
  `check_args_after` with `prefix_using_result`.
- The statement's examples are exactly the visible test cases.
- The reference passes every case through the production runner
  (`make validate-content`).

## Study code for the future quiz

`reference.py` is the interview-level code asset. Each reference must be a
complete function with the problem's exact public signature, using only the
standard library, so a quiz can quote it directly.

This design does not add quiz content, schemas, or UI. Question text and the
wrong/brute-force options belong to priority 2; this work only guarantees the
interview-level snippet exists and is correct.

## Code changes

- `backend/app/content/schema.py` — add `notes: list[str]` to
  `PatternContent` (default empty for backward compatibility).
- `backend/app/schemas/catalog.py` — add `notes` to `PatternOut`.
- `backend/app/api/catalog.py` — map pattern notes.
- `frontend/src/api/types.ts` — add `notes: string[]` to `PatternSummary`.
- `frontend/src/components/PatternCard.tsx` — render up to three notes as a
  compact bullet list.
- `content/patterns/` — add notes to the two existing files; create
  `sliding-window.yaml`, `binary-search.yaml`, `stack-monotonic.yaml`.
- `content/problems/sliding-window/`, `binary-search/`, `stack-monotonic/` —
  18 new problem directories.
- `backend/tests/test_content_inventory.py` — inventory becomes 5 patterns and
  32 problems; keep the 4-hint / 2-visible / 4-hidden assertions.
- `backend/tests/test_api_catalog.py` — pattern-set assertion includes the new
  branches; add a notes assertion.
- Frontend fixtures in `Dashboard.test.tsx`, `Patterns.test.tsx`, and a new
  `PatternCard` test — add `notes` and assert rendering.
- `README.md` and `CLAUDE.md` — update the pattern/problem counts.

No database, runner, XP, mastery, hint, or tutor changes.

## Validation and Definition of Done

- `make validate-content` exits 0 with all 32 references.
- `make check` exits 0.
- The content inventory test proves 5 patterns, 32 problems, and the per-problem
  counts.
- The Patterns page shows five branches, each with notes at card level.
- A spot-check of one new problem exercises hints 1-4, run, and submit.
- No hidden-case details appear in any response.

## Implementation Order

1. Pattern notes: schema, API, frontend, and the two existing YAML files, with
   tests. This is independent of new problems.
2. Sliding Window: pattern YAML plus six problems; run content validation.
3. Binary Search: pattern YAML plus six problems; run content validation.
4. Stack & Monotonic Stack: pattern YAML plus six problems; run content
   validation.
5. Update inventory tests, README/CLAUDE counts, and run the full gate.

Content is authored in batches so a validation failure is isolated to one
pattern.

## Risks and Decisions

- **Authoring volume.** Eighteen full bundles are the bulk of the work; the
  batch order keeps each reviewable.
- **Determinism.** Tie-breaks are fixed in the statements: leftmost minimum
  window, -1 for absent next-greater, truncate-toward-zero division in RPN.
- **Floats.** The only float output is the median of two sorted arrays; halves
  are exact in binary, so `==` comparisons stay safe.
- **Schema ripple.** Adding `notes` touches Pydantic, the API, TypeScript
  types, and fixtures; the first batch includes all of it.
- **Quiz coupling.** Keeping references as complete functions limits rework
  when the quiz is designed.
- **Commits.** No commits until the user asks for them.


