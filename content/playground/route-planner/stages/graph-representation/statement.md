# Graph Representation

You are given a list of roads, where each road is a two-element list `[a, b]`
naming the two locations it connects. Roads are **undirected**: `[a, b]`
connects `a` to `b` and `b` to `a`.

Return an adjacency map `dict[str, list[str]]` describing the road network.

## Rules

- Every location that appears in any road must be a key in the returned map.
- Each key maps to its sorted, distinct list of neighbors.
- A self-loop `[a, a]` adds no edge.
- Duplicate roads count only once, no matter how they are ordered.
- An empty `connections` list returns `{}`.

## Examples

`connections = [["A", "B"], ["B", "C"]]` returns

```python
{"A": ["B"], "B": ["A", "C"], "C": ["B"]}
```

`connections = [["H", "A"], ["H", "B"], ["A", "B"]]` returns

```python
{"A": ["B", "H"], "B": ["A", "H"], "H": ["A", "B"]}
```

The examples above are also the visible test cases.
