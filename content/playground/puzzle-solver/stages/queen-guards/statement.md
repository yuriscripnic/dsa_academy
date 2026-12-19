# Queen Guards

Given a board `size`, count how many ways `size` queens can be placed on a
`size` by `size` board so that no two queens attack each other. Queens attack
along rows, columns, and diagonals.

## Rules

- Place exactly one queen in each row, from row 0 to row `size - 1`.
- Within a row, try columns in ascending order.
- A column choice is safe when no earlier queen shares its column or either
  diagonal.
- Backtrack as soon as a partial placement cannot be extended.
- `size == 0` has one arrangement, the empty board.
- A negative `size` has no arrangements and returns `0`.

## Trace state

Represent the row-by-row search as a decision tree. The root node marks the
empty board. Placing a queen at `(row, col)` adds a node with id and label
`r{row}c{col}` under the current placement node, connected by an edge labeled
`c{col}`. `path` lists the node ids from the root to the placement being
explored.

Emit these event types:

- `decide` when a safe queen placement adds a node and becomes the new path tip.
- `backtrack` when returning from a placement to its parent, including when a
  branch is a dead end.
- `solution` when a complete placement is found, appending its label to
  `solutions`.
- `complete` after the search finishes.

A dead-end placement node is added to `pruned` when its subtree finishes
without producing any solution. Each solution label joins its `r{row}c{col}`
placements in row order with `-`, for example
`r0c1-r1c3-r2c0-r3c2`; the empty board's arrangement has the empty label.
Every event's `state` must contain full `tree_nodes` and `tree_edges` snapshots
plus `path`, `pruned`, and `solutions`.

## Examples

With `size = 4`, the result is:

```python
2
```

With `size = 1`, the result is:

```python
1
```

The examples above are also the visible test cases.
