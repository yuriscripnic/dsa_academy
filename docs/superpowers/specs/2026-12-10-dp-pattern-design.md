# Dynamic Programming Pattern — Design

**Date:** 2026-12-10
**Status:** Proposed
**Scope:** Content only — one pattern card, six problems, one quiz file, count updates

## Intent

Dynamic Programming is the largest gap in the curriculum. The app covers
Arrays & Hash Maps, Two Pointers, Sliding Window, Binary Search, and Stack &
Monotonic Stack, but a Senior/Staff interview loop routinely includes DP. This
adds DP as the sixth pattern with enough authored problems to teach state,
recurrence, base cases, and loop order, and it gives the quiz interview-level
reference code to draw from.

## Goals

- Add `dynamic-programming` as pattern order 6 with the full card fields.
- Author six problems: 2 beginner, 3 intermediate, 1 advanced.
- Give every problem four hints, at least two visible cases, at least four
  hidden cases, a starter, and a reference that passes the production runner.
- Add a two-question DP quiz with exactly one wrong, one brute, and one
  interview option per question.
- Keep statements original, outputs deterministic, and values JSON-serializable.
- Update inventory/count assertions and the README/CLAUDE counts.
- Totals after this work: 6 patterns, 38 problems.

## Non-goals

- Advanced DP families beyond this set: bitmask, digit, tree, interval, and
  profile DP.
- Pattern detail pages, a new schema, new API routes, or UI changes.
- XP, mastery, hint, runner, tutor, or database changes.
- Rewriting the quiz or dashboard.

## Pattern Card

`content/patterns/dynamic-programming.yaml`:

- **Description:** Break a problem into overlapping subproblems, define a
  state, and reuse solved states instead of recomputing them.
- **Notes:**
  - Define the state and recurrence before writing loops.
  - Overlapping subproblems and optimal substructure are the signal.
  - Choose memoization or tabulation; both need a base case.
- **Recognition signals:** the same subproblem recurs; an optimal answer is
  built from optimal smaller answers; counting ways, min/max cost, or
  feasibility over choices.
- **Use when:** sequences, grids, knapsack-style choices, or string alignment;
  a greedy choice is not obviously safe.
- **Avoid when:** subproblems are independent (divide and conquer), a greedy
  exchange argument is provable, or the state space is too large.
- **Typical complexity:** O(states × transitions); often O(n), O(n²), or O(nm).
- **Common mistakes:** missing or wrong base cases; reading a state before it
  is computed (wrong loop order); keeping dimensions the recurrence does not
  need.
- **Order:** 6.

## Problem Set

| Slug | Title | Difficulty | Signature | Complexity |
|---|---|---|---|---|
| `climb-stairs` | Climbing Stairs | beginner | `climb_stairs(n: int) -> int` | O(n) / O(1) |
| `max-subarray` | Maximum Subarray | beginner | `max_subarray(nums: list[int]) -> int` | O(n) / O(1) |
| `house-robber` | House Robber | intermediate | `rob(nums: list[int]) -> int` | O(n) / O(1) |
| `coin-change` | Coin Change | intermediate | `coin_change(coins: list[int], amount: int) -> int` | O(amount·coins) / O(amount) |
| `longest-increasing-subsequence` | Longest Increasing Subsequence | intermediate | `length_of_lis(nums: list[int]) -> int` | O(n²) / O(n) |
| `edit-distance` | Edit Distance | advanced | `min_distance(word1: str, word2: str) -> int` | O(mn) / O(mn) |

Each problem gets the standard bundle: `meta.yaml`, `statement.md`,
`hints.yaml` (levels 1-4), `tests.yaml`, `reference.py`, `starter.py`.

## Problem Cases

The first two cases in each list are visible; the rest are hidden. Statements
must match these examples exactly.

### `climb-stairs`

You may climb 1 or 2 steps. Return the number of distinct ways to reach step
`n`. `1 <= n <= 45`.

- `n = 2` → `2`
- `n = 3` → `3`
- `n = 1` → `1`
- `n = 5` → `8`
- `n = 10` → `89`
- `n = 45` → `1836311903`

### `max-subarray`

Return the largest sum of a non-empty contiguous subarray. `1 <= len(nums) <=
10^5`; values may be negative.

- `[-2, 1, -3, 4, -1, 2, 1, -5, 4]` → `6`
- `[1]` → `1`
- `[-1]` → `-1`
- `[-2, -1]` → `-1`
- `[5, 4, -1, 7, 8]` → `23`
- `[1, -1, 1, -1]` → `1`

### `house-robber`

Choose non-adjacent houses to maximize the sum. `1 <= len(nums) <= 100`;
`0 <= nums[i] <= 400`.

- `[1, 2, 3, 1]` → `4`
- `[2, 7, 9, 3, 1]` → `12`
- `[5]` → `5`
- `[2, 1, 1, 2]` → `4`
- `[0, 0, 0]` → `0`
- `[10, 1, 1, 10]` → `20`

### `coin-change`

Return the fewest coins needed for `amount`, with unlimited coins, or `-1` when
impossible. `1 <= len(coins) <= 12`; `1 <= coins[i] <= 10^4`; `0 <= amount <=
10^4`.

- `[1, 2, 5], 11` → `3`
- `[2], 3` → `-1`
- `[1], 0` → `0`
- `[2, 5, 10, 1], 27` → `4`
- `[186, 419, 83, 408], 6249` → `20`
- `[3, 7], 5` → `-1`

### `longest-increasing-subsequence`

Return the length of the longest strictly increasing subsequence (not
necessarily contiguous). `1 <= len(nums) <= 300`; `-10^4 <= nums[i] <= 10^4`.

- `[10, 9, 2, 5, 3, 7, 101, 18]` → `4`
- `[0, 1, 0, 3, 2, 3]` → `4`
- `[7, 7, 7, 7]` → `1`
- `[1]` → `1`
- `[4, 10, 4, 3, 8, 9]` → `3`
- `[1, 3, 6, 7, 9, 4, 10, 5, 6]` → `6`

### `edit-distance`

Return the minimum number of insertions, deletions, and replacements to turn
`word1` into `word2`. `0 <= len(word1), len(word2) <= 500`.

- `"horse", "ros"` → `3`
- `"intention", "execution"` → `5`
- `"", ""` → `0`
- `"", "abc"` → `3`
- `"abc", ""` → `3`
- `"kitten", "sitting"` → `3`

## Quiz

`content/quizzes/dynamic-programming.yaml`, two questions:

1. `dp-climb-state` — "You can climb 1 or 2 steps. How many distinct ways reach
   step n? Which approach do you present?"
   - interview: bottom-up `ways[i] = ways[i-1] + ways[i-2]` with two rolling
     values.
   - wrong: return `n`.
   - brute: enumerate every sequence of 1s and 2s recursively.
   - explanation: the last step is either 1 or 2, so the count is the sum of
     the two previous counts; enumeration repeats subproblems.
2. `dp-coin-greedy` — "Find the fewest coins for an amount with arbitrary
   denominations. Which plan is safe?"
   - interview: bottom-up DP over amounts, `dp[a] = min(dp[a-c]+1)`.
   - wrong: always take the largest coin that fits.
   - brute: try every combination recursively.
   - explanation: greedy fails when a locally large coin blocks a better
     combination; the DP considers every last coin.

Authored option order varies so the answer position carries no signal.

## Counts and Tests to Update

- `backend/tests/test_content_inventory.py` — add the six slugs to `EXPECTED`.
- `backend/tests/test_content.py` — add `dynamic-programming` to the pattern
  set; `len(bundle.problems) == 38`.
- `backend/tests/test_api_catalog.py` — add the pattern slug to the expected
  set.
- `backend/tests/test_api_meta.py` — `len(body["patterns"]) == 6`.
- `backend/tests/test_api_quiz.py` — `len(body) == 12` and add
  `dynamic-programming` to the pattern set.
- `README.md` and `CLAUDE.md` — six patterns, 38 problems.
- `docs/product-spec.md` §1a — note DP delivered after implementation.

## Validation

- `make validate-content` runs all 38 references through the production runner.
- `make check` passes.
- Each reference uses only the standard library and the exact public signature.
- Hidden cases carry no expected/actual values to the client, as today.
- The LIS reference is O(n²) and its cases stay at `n <= 300` so it finishes
  well inside the runner timeout.

## Risks

- **Authoring volume.** Six full bundles are the bulk of the work; author and
  validate one problem at a time.
- **Greedy traps.** Coin Change must include cases where greedy fails
  (`[186,419,83,408], 6249`); the reference is DP, not greedy.
- **Complexity drift.** LIS and Edit Distance must stay within the runner's
  time and memory limits; the case sizes above are chosen for that.
- **Originality.** Statements are original; do not claim official LeetCode
  status.

