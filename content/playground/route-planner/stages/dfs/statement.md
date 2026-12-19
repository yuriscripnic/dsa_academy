# Depth-first search

Given an adjacency map `graph` and a starting node `start`, return the nodes
reachable from `start` in depth-first preorder.

Follow the first neighbor of a node as far as possible before backing up to
try the next neighbor. Visit each node's neighbors in the exact order they
appear in its adjacency list, and record a node when it is first visited. Every
reachable node appears exactly once, and unreachable nodes are left out.

Either a recursive implementation or an explicit stack is acceptable; both
produce the same preorder when neighbors are processed in adjacency-list order.

If `start` is not a key in `graph`, return an empty list.

## Examples

With the chain
`graph = {"A": ["B"], "B": ["A", "C"], "C": ["B", "D"], "D": ["C"]}` and
`start = "A"`, the result is:

```python
["A", "B", "C", "D"]
```

With `graph = {"A": ["B", "C"], "B": ["A", "D"], "C": ["A", "D"], "D": ["B", "C"]}`
and `start = "A"`, the result is:

```python
["A", "B", "D", "C"]
```

The examples above are also the visible test cases.
