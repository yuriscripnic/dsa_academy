# Grid Routes

Given `grid`, a rectangular list of rows where `0` marks an open cell and `1`
marks a blocked cell, return the number of paths from the top-left cell to the
bottom-right cell. A path may move only one cell right or one cell down at a
time and may not enter a blocked cell.

## Rules

- Open cells are marked `0`; blocked cells are marked `1`.
- Move only right or down from the top-left cell to the bottom-right cell.
- A blocked start cell, a blocked end cell, or a grid with no cells has `0`
  routes.
- Each distinct sequence of moves through open cells counts once.
- The top-left open cell is reached by one empty route.

## Trace state

Fill a DP table with the same shape as `grid`, initialized to zeros. For each
cell in row-major order, set its value to `0` if blocked, `1` if it is the open
top-left cell, and otherwise the sum of its upper and left neighbors. Emit one
`step` event per filled cell whose `state` carries:

- `table`: the current table as rows of numbers.
- `current`: `[row, col]` of the cell just filled.
- `deps`: `[[row, col], ...]` for the neighbor cells read during this step
  (empty for the start cell and for blocked cells).

## Examples

With `grid = [[0, 0], [0, 0]]`, the result is:

```python
2
```

With `grid = [[0, 1], [0, 0]]`, the result is:

```python
1
```

The examples above are also the visible test cases.
