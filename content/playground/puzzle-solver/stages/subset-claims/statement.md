# Subset Claims

Given a list of `items`, return every subset of `items`. Each subset keeps the
items in the same order they appear in the input, and duplicate items are kept
as separate positions.

## Rules

- Decide for each item, in order, whether to exclude it or include it.
- Explore the exclude branch before the include branch at every item.
- Every subset preserves the original order of the input items.
- Duplicate values are not removed.
- An empty `items` list has one subset: the empty list.

## Trace state

Represent the recursion as a decision tree. Start with a root node; each
excluded item adds a child labeled `skip <item>` through an `exclude` edge, and
each included item adds a child labeled `take <item>` through an `include`
edge. The `path` is the list of node ids from the root to the current decision.

Emit these event types:

- `decide` when moving down to a new exclude or include child.
- `backtrack` when returning from a child to its parent.
- `solution` when the last item has been decided, appending the subset's text
  label to `solutions`.
- `complete` after the whole traversal finishes.

Every event's `state` must contain full `tree_nodes` and `tree_edges` snapshots
plus `path`, `pruned`, and `solutions`. Format a subset label by wrapping the
chosen values in square brackets and separating them with a comma and a space,
for example `[a, b]`; the empty subset is `[]`. `pruned` stays empty because no
branch is rejected early.

## Examples

With `items = ["a", "b"]`, the result is:

```python
[[], ["b"], ["a"], ["a", "b"]]
```

With `items = ["x"]`, the result is:

```python
[[], ["x"]]
```

The examples above are also the visible test cases.
