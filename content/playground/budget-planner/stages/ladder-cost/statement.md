# Ladder Cost

Given `costs`, where `costs[i]` is the cost of standing on step `i`, return
the minimum total cost to climb from below the staircase to the top at index
`len(costs)`. You may begin on step `0` or step `1`, paying that step's cost,
and each move climbs one or two steps, paying the cost of the step you land on.
Reaching the top index is free.

## Rules

- Step `i` costs `costs[i]`.
- The climb starts on step `0` or step `1`; the cost of the starting step is
  paid.
- Every move advances one or two steps.
- The top is index `len(costs)`; stepping onto the top costs nothing.
- An empty `costs` list returns `0`.
- With one step in `costs`, starting on step `1` already places you at the
  top, so the result is `0`.

## Trace state

Fill a 1-D DP table with one cell per step: `dp[i]` is the minimum cost to
reach and pay for step `i`. The first two cells hold `costs[0]` and `costs[1]`.
Each later cell is `costs[i] + min(dp[i - 1], dp[i - 2])`.

Emit one `step` event per filled cell. Because the table is one-dimensional,
`state` carries `table` as a single row `[dp]`, `current` as `[0, i]`, and
`deps` as the coordinates read: `[]` for the first two base cells, then
`[[0, i - 1], [0, i - 2]]`. After filling, the top can be reached from the last
step (climb one) or the second-to-last step (climb two), so return the smaller
of those two cells. When `costs` has one element, return `0`; when it is empty,
return `0`.

## Examples

With `costs = [10, 15]`, the result is:

```python
10
```

With `costs = [10, 15, 20]`, the result is:

```python
15
```

The examples above are also the visible test cases.
