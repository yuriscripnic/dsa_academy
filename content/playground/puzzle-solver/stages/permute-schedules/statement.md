# Permute Schedules

Given a list of `items`, return every ordering of those items. Each ordering
contains every item exactly once, and duplicate values are kept as separate
positions in the input.

## Rules

- Build each ordering one position at a time from left to right.
- At each position, try unused items in the order they appear in the input.
- An item used earlier in an ordering cannot be used again in that ordering.
- Duplicate values stay distinct by position, so repeated items can produce
  repeated orderings.
- An empty `items` list has one ordering: the empty list.

## Trace state

Represent the recursion as a decision tree. The root starts the ordering; each
chosen item adds a child labeled `pick <item>` through an edge labeled with the
position being filled. `path` lists the node ids from the root to the current
choice.

Emit these event types:

- `decide` when choosing an unused item for the next position.
- `backtrack` when undoing a choice and returning to the parent node.
- `solution` when every position is filled, appending the ordering's text label
  to `solutions`.
- `complete` after all orderings have been explored.

Every event's `state` must contain full `tree_nodes` and `tree_edges` snapshots
plus `path`, `pruned`, and `solutions`. Format an ordering label by wrapping the
items in square brackets and separating them with a comma and a space, for
example `[a, b]`; the empty ordering is `[]`. `pruned` stays empty because every
candidate choice is explored.

## Examples

With `items = ["a", "b"]`, the result is:

```python
[["a", "b"], ["b", "a"]]
```

With `items = ["x"]`, the result is:

```python
[["x"]]
```

The examples above are also the visible test cases.
