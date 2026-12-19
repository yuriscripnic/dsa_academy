# A* search

You are given a weighted adjacency map `graph`, a start location `start`, a
goal location `goal`, and a heuristic estimate `heuristic`. Each entry
`graph[node][neighbor] = weight` is an undirected road with a positive integer
travel weight, and `heuristic[node]` estimates the remaining travel cost from
`node` to `goal`.

Run A* search from `start` to `goal` and return the route as a list of node
ids from `start` to `goal`. Both endpoints are included in the returned path.

## Rules

- Read a node's heuristic as `heuristic.get(node, 0)`, so any missing entry is
  treated as `0`.
- Return `[]` if `start` or `goal` is not a key in `graph` (including the
  empty graph), or if `goal` cannot be reached from `start`.
- If `start == goal` and that node exists in `graph`, return `[start]`.
- Give `start` a `g` value of `0`. Use a min-heap of `(f, counter, node)`
  entries where `f = g + h` and `counter` increases with every push so nodes
  with equal `f` pop in first-pushed order.
- Process each node's neighbors in adjacency-dict order. Expand each node at
  most once by skipping stale heap entries, and relax a neighbor only when the
  candidate `g` is strictly smaller than the best `g` known for that neighbor.
- When `goal` is popped, rebuild the path from the `parent` map from `goal`
  back to `start` and return it in forward order. If the heap empties first,
  return `[]`.

## Trace state

Emit `heap_push`, `heap_pop`, `edge_relaxed`, `dist_updated`, and `complete`
events whose `state` carries the weighted-graph keys `visited`, `frontier`,
`current`, and `edge`, plus `dist` for the `g` map, `pq` as `[[f, node], ...]`
in heap-array order, and `parent` as `{node: previous_or_null}`. Finish with a
`path_completed` event whose `state.path` is the returned path.

## Examples

With `graph = {"A": {"B": 4}, "B": {"A": 4}}`, `start = "A"`, `goal = "B"`,
and `heuristic = {"B": 2}`, the result is:

```python
["A", "B"]
```

With
`graph = {"S": {"A": 1, "B": 5}, "A": {"S": 1, "C": 2}, "B": {"S": 5, "C": 1}, "C": {"A": 2, "B": 1}}`,
`start = "S"`, `goal = "C"`, and `heuristic = {"A": 2, "B": 1, "C": 0}`, the
result is:

```python
["S", "A", "C"]
```

The examples above are also the visible test cases.
