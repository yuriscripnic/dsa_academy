# Dijkstra's algorithm

You are given a weighted adjacency map `graph` and a start location `start`.
Each entry `graph[node][neighbor] = weight` is an undirected road with a
positive integer travel weight.

Return a dictionary mapping every location reachable from `start` to its
shortest total travel distance from `start`. Include `start` itself with
distance `0`, and omit locations that cannot be reached. If `start` is not a
key in `graph`, return `{}`.

## Rules

- Process each node's neighbors in the order they appear in its adjacency
  dictionary.
- Use a min-heap whose entries are `(distance, counter, node)`, where
  `counter` increases with every push so equal distances pop in FIFO order.
- Nodes pop in non-decreasing distance order; skip stale heap entries whose
  node has already been finalized.

## Trace state

Emit `heap_push`, `heap_pop`, `edge_relaxed`, `dist_updated`, and `complete`
events whose `state` carries `visited`, `frontier`, `dist`, `pq`, `current`,
and `edge`. `pq` is the heap as a list of `[distance, node]` pairs in actual
heap-array order, and `frontier` lists the node ids currently in the heap.

## Examples

With `graph = {"A": {"B": 1, "C": 4}, "B": {"A": 1, "C": 2}, "C": {"A": 4, "B": 2}}`
and `start = "A"`, the result is:

```python
{"A": 0, "B": 1, "C": 3}
```

With the weighted line
`graph = {"A": {"B": 2}, "B": {"A": 2, "C": 3}, "C": {"B": 3}}` and
`start = "A"`, the result is:

```python
{"A": 0, "B": 2, "C": 5}
```

The examples above are also the visible test cases.
