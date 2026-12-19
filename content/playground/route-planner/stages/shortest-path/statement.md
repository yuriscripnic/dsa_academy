# Shortest Path

You are given a weighted adjacency map `graph`, a start location `start`, and
a goal location `goal`. Each entry `graph[node][neighbor] = weight` is an
undirected road with a positive integer travel weight.

Use Dijkstra's algorithm to find the minimum-weight route from `start` to
`goal`, then return the route as a list of node ids from `start` to `goal`.
Both endpoints are included in the returned path.

## Rules

- Return `[]` if `start` or `goal` is not present in `graph`, or if `goal`
  cannot be reached from `start`.
- If `start == goal` and that node exists in `graph`, return `[start]`.
- Process each node's neighbors in adjacency-dict order. The test graphs have
  a unique minimum-weight route, so tie-breaking never changes the answer.
- Track each node's predecessor in a `parent` map and rebuild the path from
  `goal` back to `start` once the search ends.

## Trace state

Emit the same `heap_push`, `heap_pop`, `edge_relaxed`, `dist_updated`, and
`complete` events as Dijkstra's algorithm, with `parent` included in every
`state`. Finish with a `path_completed` event carrying the reconstructed route
in `state.path`.

## Examples

With `graph = {"A": {"B": 3}, "B": {"A": 3}}`, `start = "A"`, and `goal = "B"`,
the result is:

```python
["A", "B"]
```

With `graph = {"A": {"B": 1}, "B": {"A": 1, "C": 2}, "C": {"B": 2}}`,
`start = "A"`, and `goal = "C"`, the result is:

```python
["A", "B", "C"]
```

The examples above are also the visible test cases.
