# Weighted Graph

You are given a list of roads, where each road is a three-element list
`[u, v, w]` naming two locations and the positive integer weight `w` of the
road between them. Roads are **undirected**: `[u, v, w]` connects `u` to `v`
and `v` to `u` with the same weight.

Return a weighted adjacency map `dict[str, dict[str, int]]` describing the
road network.

## Rules

- Every location that appears in any road must be a key in the returned map.
- Each key maps to a dictionary whose keys are its neighbors and whose values
  are the road weights.
- A self-loop `[u, u, w]` adds no edge.
- Duplicate roads count only once. If the same pair appears with different
  weights, keep the smallest weight in both directions.
- An empty `connections` list returns `{}`.

## Examples

`connections = [["A", "B", 5]]` returns

```python
{"A": {"B": 5}, "B": {"A": 5}}
```

`connections = [["A", "B", 5], ["B", "C", 2]]` returns

```python
{"A": {"B": 5}, "B": {"A": 5, "C": 2}, "C": {"B": 2}}
```

The examples above are also the visible test cases.
