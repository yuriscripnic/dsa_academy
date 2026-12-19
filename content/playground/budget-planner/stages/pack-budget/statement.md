# Pack Budget

Given `items`, a list of `[cost, value]` pairs, and `budget`, return the largest
total value obtainable by choosing a subset of the items whose total cost is at
most `budget`. Each item may be used at most once.

## Rules

- Each item is `[cost, value]` with integer cost and value.
- Each item is either taken once or skipped; it cannot be taken twice.
- The sum of the costs of the chosen items must be at most `budget`.
- A `budget` of zero or less, or an empty `items` list, returns `0`.

## Trace state

Build a DP table with one row per item prefix from `0` through `len(items)` and
one column per capacity from `0` through `budget`. Row `0` and column `0` are
zero-filled base cells. For an item `i - 1` with `[cost, value]`, cell
`dp[i][capacity]` is the better of:

- skipping the item: `dp[i - 1][capacity]`;
- taking the item when `cost <= capacity`:
  `dp[i - 1][capacity - cost] + value`.

The `deps` list records every cell read while computing the entry: the skip
cell always, plus the take cell when the item fits. Emit one `step` event for
every table cell in row-major order, with `state` carrying `table` (the table
so far as rows of numbers), `current` (`[i, capacity]`), and `deps` (empty for
base cells).

## Examples

With `items = [[2, 3], [3, 4]]` and `budget = 5`, the result is:

```python
7
```

With `items = [[5, 10]]` and `budget = 3`, the result is:

```python
0
```

The examples above are also the visible test cases.
