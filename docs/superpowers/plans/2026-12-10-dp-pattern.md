# Dynamic Programming Pattern Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `dynamic-programming` as the sixth pattern with six authored problems, a two-question quiz, and updated counts.

**Architecture:** Content-only change. A new pattern YAML makes the slug valid; six problem bundles under `content/problems/dynamic-programming/` use the existing loader, runner, hints, and mastery rules; a quiz YAML uses the existing browser-graded format. Only inventory/count assertions and docs change.

**Tech Stack:** YAML, Markdown, Python 3.12, pytest, the existing `make validate-content` runner.

**Spec:** `docs/superpowers/specs/2026-12-10-dp-pattern-design.md`

## Global Constraints

- Every problem has exactly four hints (levels 1-4), at least two visible cases, and at least four hidden cases.
- Statements are original; never claim official LeetCode status.
- Inputs, outputs, and expected values are JSON-serializable and deterministic.
- Every reference is a self-contained function with the exact public signature and uses only the standard library.
- The statement's examples are exactly the visible test cases.
- `make validate-content` must pass every reference through the production runner.
- Do not change the loader, schema, runner, XP, mastery, hints, tutor, or database.
- Keep existing content unchanged.
- Use `backend/.venv/bin/pytest` and `make validate-content`; `uv run` can exit 120 silently.

## Review Focus

1. A reference that passes the visible examples but fails a hidden edge case (negative values, empty inputs, impossible amounts, duplicates, single elements).
2. LIS, Coin Change, or Edit Distance exceeding the runner's time or memory limits; keep case sizes within the spec.
3. A bundle with the wrong hint levels, fewer than two visible cases, or fewer than four hidden cases.
4. A quiz question missing one of `wrong`/`brute`/`interview`, or a duplicate question id.
5. Count assertions and docs left at five patterns / 32 problems / ten quiz questions.

## File Structure

- `content/patterns/dynamic-programming.yaml` — pattern card, order 6.
- `content/problems/dynamic-programming/<slug>/` — six bundles, each with
  `meta.yaml`, `statement.md`, `hints.yaml`, `tests.yaml`, `reference.py`,
  `starter.py`.
- `content/quizzes/dynamic-programming.yaml` — two quiz questions.
- `backend/tests/test_content_inventory.py` — six new slugs in `EXPECTED`.
- `backend/tests/test_content.py` — pattern set and problem count 38.
- `backend/tests/test_api_catalog.py` — pattern set includes DP.
- `backend/tests/test_api_meta.py` — dashboard pattern count 6.
- `backend/tests/test_api_quiz.py` — 12 questions and the DP pattern.
- `README.md`, `CLAUDE.md`, `docs/product-spec.md` — counts and delivered note.

## Task 1: Pattern card and count scaffolding

**Files:**
- Create: `content/patterns/dynamic-programming.yaml`
- Modify: `backend/tests/test_content.py`
- Modify: `backend/tests/test_content_inventory.py`
- Modify: `backend/tests/test_api_catalog.py`
- Modify: `backend/tests/test_api_meta.py`

**Interfaces:**
- Produces: pattern slug `dynamic-programming`, order `6`, with `notes`,
  `recognition_signals`, `use_when`, `avoid_when`, `typical_complexity`, and
  `common_mistakes` from the spec.
- The six problem slugs registered in the inventory:
  `climb-stairs`, `max-subarray`, `house-robber`, `coin-change`,
  `longest-increasing-subsequence`, `edit-distance`.

- [ ] **Step 1: Create the pattern card**

Create `content/patterns/dynamic-programming.yaml` with the fields from the
spec's "Pattern Card" section: slug, title `Dynamic Programming`, the
description, three notes, recognition signals, use/avoid lists, typical
complexity, common mistakes, and `order: 6`.

- [ ] **Step 2: Update the count assertions**

In `backend/tests/test_content.py`, add `"dynamic-programming"` to the pattern
set and change `len(bundle.problems) == 32` to `== 38`. In
`backend/tests/test_content_inventory.py`, add the six slugs to `EXPECTED`. In
`backend/tests/test_api_catalog.py`, add the pattern slug to the expected set.
In `backend/tests/test_api_meta.py`, change the dashboard pattern count from
`5` to `6`.

The content/inventory tests stay red until Task 7 because their problem counts
and slugs describe the finished state; run the catalog and meta tests now.

- [ ] **Step 3: Run the pattern-level tests**

Run: `cd backend && .venv/bin/pytest tests/test_api_catalog.py tests/test_api_meta.py -q`
Expected: PASS (six patterns; the problem subset assertions still pass).

- [ ] **Step 4: Commit**

```bash
git add content/patterns/dynamic-programming.yaml backend/tests/test_content.py backend/tests/test_content_inventory.py backend/tests/test_api_catalog.py backend/tests/test_api_meta.py
git commit -m "content: add the dynamic programming pattern card"
```

## Task 2: Climbing Stairs

**Files:**
- Create: `content/problems/dynamic-programming/climb-stairs/meta.yaml`
- Create: `content/problems/dynamic-programming/climb-stairs/statement.md`
- Create: `content/problems/dynamic-programming/climb-stairs/hints.yaml`
- Create: `content/problems/dynamic-programming/climb-stairs/tests.yaml`
- Create: `content/problems/dynamic-programming/climb-stairs/reference.py`
- Create: `content/problems/dynamic-programming/climb-stairs/starter.py`

**Interfaces:**
- `climb_stairs(n: int) -> int`, `1 <= n <= 45`.
- Cases: `2→2` and `3→3` visible; `1→1`, `5→8`, `10→89`, `45→1836311903`
  hidden.

- [ ] **Step 1: Author the bundle**

`meta.yaml`: pattern `dynamic-programming`, difficulty `beginner`, 10 minutes,
function `climb_stairs`, parameter `n: int`, return `int`, time `O(n)`, space
`O(1)`, tags `[dynamic-programming, 1d-dp]`.

`statement.md`: original description; you may climb 1 or 2 steps; return the
number of distinct ways; examples exactly the two visible cases.

`hints.yaml`: level 1 — count small `n` by hand and look for a pattern; level 2
— the last step is either 1 or 2, so a way ends with a smaller way; level 3 —
`ways[i] = ways[i-1] + ways[i-2]` with bases `ways[1]=1, ways[2]=2`; level 4 —
pseudocode with two rolling values.

`tests.yaml`: the six cases above, the first two `visible: true`.

`reference.py`: bottom-up recurrence with two variables.

`starter.py`: the signature with a docstring and `raise NotImplementedError`.

- [ ] **Step 2: Validate every reference**

Run: `make validate-content`
Expected: the count increases by one and prints no `FAIL` lines.

- [ ] **Step 3: Commit**

```bash
git add content/problems/dynamic-programming/climb-stairs
git commit -m "content: add climbing stairs"
```

## Task 3: Maximum Subarray

**Files:**
- Create: `content/problems/dynamic-programming/max-subarray/meta.yaml`
- Create: `content/problems/dynamic-programming/max-subarray/statement.md`
- Create: `content/problems/dynamic-programming/max-subarray/hints.yaml`
- Create: `content/problems/dynamic-programming/max-subarray/tests.yaml`
- Create: `content/problems/dynamic-programming/max-subarray/reference.py`
- Create: `content/problems/dynamic-programming/max-subarray/starter.py`

**Interfaces:**
- `max_subarray(nums: list[int]) -> int`, non-empty, values may be negative.
- Cases: `[-2,1,-3,4,-1,2,1,-5,4]→6` and `[1]→1` visible; `[-1]→-1`,
  `[-2,-1]→-1`, `[5,4,-1,7,8]→23`, `[1,-1,1,-1]→1` hidden.

- [ ] **Step 1: Author the bundle**

`meta.yaml`: difficulty `beginner`, 15 minutes, parameter `nums: list[int]`,
return `int`, time `O(n)`, space `O(1)`, tags `[dynamic-programming, kadane]`.

`statement.md`: largest sum of a non-empty contiguous subarray; negative values
allowed; examples are the two visible cases.

`hints.yaml`: level 1 — consider the best subarray ending at each index; level
2 — either extend the previous subarray or start fresh; level 3 — Kadane's
recurrence `current = max(x, current + x)` and `best = max(best, current)`;
level 4 — pseudocode.

`tests.yaml`: the six cases above, first two visible.

`reference.py`: Kadane's algorithm, returning `best`.

`starter.py`: signature, docstring, `raise NotImplementedError`.

- [ ] **Step 2: Validate every reference**

Run: `make validate-content`
Expected: no `FAIL` lines.

- [ ] **Step 3: Commit**

```bash
git add content/problems/dynamic-programming/max-subarray
git commit -m "content: add maximum subarray"
```

## Task 4: House Robber

**Files:**
- Create: `content/problems/dynamic-programming/house-robber/meta.yaml`
- Create: `content/problems/dynamic-programming/house-robber/statement.md`
- Create: `content/problems/dynamic-programming/house-robber/hints.yaml`
- Create: `content/problems/dynamic-programming/house-robber/tests.yaml`
- Create: `content/problems/dynamic-programming/house-robber/reference.py`
- Create: `content/problems/dynamic-programming/house-robber/starter.py`

**Interfaces:**
- `rob(nums: list[int]) -> int`, `1 <= len(nums) <= 100`, `0 <= nums[i] <= 400`.
- Cases: `[1,2,3,1]→4` and `[2,7,9,3,1]→12` visible; `[5]→5`, `[2,1,1,2]→4`,
  `[0,0,0]→0`, `[10,1,1,10]→20` hidden.

- [ ] **Step 1: Author the bundle**

`meta.yaml`: difficulty `intermediate`, 20 minutes, parameter `nums:
list[int]`, return `int`, time `O(n)`, space `O(1)`, tags
`[dynamic-programming, 1d-dp]`.

`statement.md`: choose non-adjacent houses to maximize the sum; examples are the
two visible cases.

`hints.yaml`: level 1 — decide skip or take for each house; level 2 — taking a
house excludes its neighbor; level 3 — `dp[i] = max(dp[i-1], dp[i-2]+nums[i])`;
level 4 — pseudocode with two rolling values.

`tests.yaml`: the six cases above, first two visible.

`reference.py`: bottom-up DP with two variables.

`starter.py`: signature, docstring, `raise NotImplementedError`.

- [ ] **Step 2: Validate every reference**

Run: `make validate-content`
Expected: no `FAIL` lines.

- [ ] **Step 3: Commit**

```bash
git add content/problems/dynamic-programming/house-robber
git commit -m "content: add house robber"
```

## Task 5: Coin Change

**Files:**
- Create: `content/problems/dynamic-programming/coin-change/meta.yaml`
- Create: `content/problems/dynamic-programming/coin-change/statement.md`
- Create: `content/problems/dynamic-programming/coin-change/hints.yaml`
- Create: `content/problems/dynamic-programming/coin-change/tests.yaml`
- Create: `content/problems/dynamic-programming/coin-change/reference.py`
- Create: `content/problems/dynamic-programming/coin-change/starter.py`

**Interfaces:**
- `coin_change(coins: list[int], amount: int) -> int`; unlimited coins; `-1`
  when impossible; `1 <= len(coins) <= 12`, `1 <= coins[i] <= 10^4`,
  `0 <= amount <= 10^4`.
- Cases: `[1,2,5],11→3` and `[2],3→-1` visible; `[1],0→0`,
  `[2,5,10,1],27→4`, `[186,419,83,408],6249→20`, `[3,7],5→-1` hidden.

- [ ] **Step 1: Author the bundle**

`meta.yaml`: difficulty `intermediate`, 25 minutes, parameters `coins:
list[int]`, `amount: int`, return `int`, time `O(amount × len(coins))`, space
`O(amount)`, tags `[dynamic-programming, unbounded-knapsack]`.

`statement.md`: fewest coins for `amount`, unlimited use, `-1` if impossible;
examples are the two visible cases.

`hints.yaml`: level 1 — solve the amount for every smaller amount first; level
2 — the last coin is one of `coins`; level 3 — `dp[a] = min(dp[a-c]+1)` over
coins `c <= a`, with `dp[0]=0` and infinity elsewhere; level 4 — pseudocode.

`tests.yaml`: the six cases above, first two visible.

`reference.py`: bottom-up DP over amounts; return `-1` when unreachable.

`starter.py`: signature, docstring, `raise NotImplementedError`.

- [ ] **Step 2: Validate every reference**

Run: `make validate-content`
Expected: no `FAIL` lines; the large `6249` case must return `20`.

- [ ] **Step 3: Commit**

```bash
git add content/problems/dynamic-programming/coin-change
git commit -m "content: add coin change"
```

## Task 6: Longest Increasing Subsequence

**Files:**
- Create: `content/problems/dynamic-programming/longest-increasing-subsequence/meta.yaml`
- Create: `content/problems/dynamic-programming/longest-increasing-subsequence/statement.md`
- Create: `content/problems/dynamic-programming/longest-increasing-subsequence/hints.yaml`
- Create: `content/problems/dynamic-programming/longest-increasing-subsequence/tests.yaml`
- Create: `content/problems/dynamic-programming/longest-increasing-subsequence/reference.py`
- Create: `content/problems/dynamic-programming/longest-increasing-subsequence/starter.py`

**Interfaces:**
- `length_of_lis(nums: list[int]) -> int`; strictly increasing; not
  necessarily contiguous; `1 <= len(nums) <= 300`.
- Cases: `[10,9,2,5,3,7,101,18]→4` and `[0,1,0,3,2,3]→4` visible;
  `[7,7,7,7]→1`, `[1]→1`, `[4,10,4,3,8,9]→3`,
  `[1,3,6,7,9,4,10,5,6]→6` hidden.

- [ ] **Step 1: Author the bundle**

`meta.yaml`: difficulty `intermediate`, 30 minutes, parameter `nums:
list[int]`, return `int`, time `O(n²)`, space `O(n)`, tags
`[dynamic-programming, sequence]`.

`statement.md`: length of the longest strictly increasing subsequence, elements
need not be contiguous; examples are the two visible cases.

`hints.yaml`: level 1 — consider the longest subsequence ending at each index;
level 2 — extend any earlier smaller value; level 3 — `dp[i] = 1 + max(dp[j])`
for `j < i` and `nums[j] < nums[i]`; level 4 — pseudocode with a nested loop.

`tests.yaml`: the six cases above, first two visible.

`reference.py`: O(n²) DP returning the maximum `dp[i]`.

`starter.py`: signature, docstring, `raise NotImplementedError`.

- [ ] **Step 2: Validate every reference**

Run: `make validate-content`
Expected: no `FAIL` lines and no timeout.

- [ ] **Step 3: Commit**

```bash
git add content/problems/dynamic-programming/longest-increasing-subsequence
git commit -m "content: add longest increasing subsequence"
```

## Task 7: Edit Distance

**Files:**
- Create: `content/problems/dynamic-programming/edit-distance/meta.yaml`
- Create: `content/problems/dynamic-programming/edit-distance/statement.md`
- Create: `content/problems/dynamic-programming/edit-distance/hints.yaml`
- Create: `content/problems/dynamic-programming/edit-distance/tests.yaml`
- Create: `content/problems/dynamic-programming/edit-distance/reference.py`
- Create: `content/problems/dynamic-programming/edit-distance/starter.py`

**Interfaces:**
- `min_distance(word1: str, word2: str) -> int`; insert, delete, replace;
  `0 <= len(word1), len(word2) <= 500`.
- Cases: `"horse","ros"→3` and `"intention","execution"→5` visible;
  `"",""→0`, `"","abc"→3`, `"abc",""→3`, `"kitten","sitting"→3` hidden.

- [ ] **Step 1: Author the bundle**

`meta.yaml`: difficulty `advanced`, 40 minutes, parameters `word1: str`,
`word2: str`, return `int`, time `O(mn)`, space `O(mn)`, tags
`[dynamic-programming, 2d-dp, strings]`.

`statement.md`: minimum insertions, deletions, and replacements to turn
`word1` into `word2`; examples are the two visible cases.

`hints.yaml`: level 1 — compare prefixes of the two strings; level 2 — when
the last characters match, no operation is needed; otherwise try insert,
delete, and replace; level 3 — `dp[i][j] = dp[i-1][j-1]` on a match, else
`1 + min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])`; level 4 — pseudocode with a
2D table and first-row/first-column bases.

`tests.yaml`: the six cases above, first two visible.

`reference.py`: bottom-up 2D DP.

`starter.py`: signature, docstring, `raise NotImplementedError`.

- [ ] **Step 2: Validate every reference**

Run: `make validate-content`
Expected: 38 validated references and no `FAIL` lines.

- [ ] **Step 3: Commit**

```bash
git add content/problems/dynamic-programming/edit-distance
git commit -m "content: add edit distance"
```

## Task 8: Quiz, counts, docs, and full verification

**Files:**
- Create: `content/quizzes/dynamic-programming.yaml`
- Modify: `backend/tests/test_api_quiz.py`
- Modify: `README.md`
- Modify: `CLAUDE.md`
- Modify: `docs/product-spec.md`

**Interfaces:**
- Quiz file with two questions, ids `dp-climb-state` and `dp-coin-greedy`,
  each with exactly one `wrong`, one `brute`, and one `interview` option and an
  explanation. Use the exact prompts and options from the spec's "Quiz"
  section.

- [ ] **Step 1: Create the quiz file**

Add `content/quizzes/dynamic-programming.yaml` with the two questions. Vary
the option order so the interview option is not always in the same position.

- [ ] **Step 2: Update the quiz test and docs**

In `backend/tests/test_api_quiz.py`, change `len(body) == 10` to `== 12` and
add `dynamic-programming` to the pattern set. In `README.md`, change five
patterns / 32 problems to six patterns / 38 problems and list Dynamic
Programming. In `CLAUDE.md`, update the curriculum counts and the pattern list.
In `docs/product-spec.md` §1a, note that DP was delivered 2026-12-10 as the
sixth pattern.

- [ ] **Step 3: Run the full content and quality gate**

Run: `make validate-content`
Expected: `validated 38 reference solutions`, no `FAIL` lines.

Run: `make check`
Expected: ruff and mypy clean, all pytest tests pass, oxlint warnings only,
tsc clean, all vitest tests pass.

- [ ] **Step 4: Commit**

```bash
git add content/quizzes/dynamic-programming.yaml backend/tests/test_api_quiz.py README.md CLAUDE.md docs/product-spec.md
git commit -m "content: add the dynamic programming quiz and counts"
```

## Self-Review

**Spec coverage**

- Pattern card and order — Task 1.
- Six problem bundles with exact signatures and cases — Tasks 2-7.
- Quiz with two questions and correct option kinds — Task 8.
- Inventory, content, catalog, meta, quiz counts — Tasks 1 and 8.
- README, CLAUDE, product spec — Task 8.
- Validation through the production runner — every task, final gate in Task 8.

**Step scan**

Each content task names the six files, the exact signature, the visible and
hidden cases, the hint progression, and the validation command. The reference
body is left to the author because the recurrence and cases determine it.

**Type consistency**

- Signatures in the tasks match the spec's problem table.
- Every case uses the same arity as its signature.
- The six slugs in Task 1's inventory match the six problem tasks.
- The quiz ids are unique and the pattern slug matches the card.

**Review Focus coverage**

1. Hidden edge cases — every task includes negative, empty, duplicate, or
   impossible-input cases in its hidden set.
2. Timeouts — LIS stays O(n²) with `n <= 300`; Coin Change is bounded by
   `amount <= 10^4`; Edit Distance by `500 × 500`.
3. Hint/case counts — the loader enforces four hints, two visible, four
   hidden; `make validate-content` and `make check` exercise it.
4. Quiz kinds — the loader enforces one of each; `test_api_quiz.py` checks
   every question.
5. Counts/docs — Task 1 and Task 8 update every assertion and count.

**Proportion**

The plan is content-heavy because the deliverable is authored content. Each
task fixes the decisions (signature, cases, hint progression) and leaves the
prose and implementation body to the author.
