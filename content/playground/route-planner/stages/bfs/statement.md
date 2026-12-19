# Breadth-first search

Given an adjacency map `graph` and a starting node `start`, return the nodes
reachable from `start` in breadth-first visit order.

Explore each node's neighbors in the exact order they appear in its adjacency
list. Record a node in the result when it is first dequeued from the queue, so
every reachable node appears exactly once. Nodes that cannot be reached from
`start` are left out.

If `start` is not a key in `graph`, return an empty list.

## Examples

With `graph = {"A": ["B", "C"], "B": ["A", "D"], "C": ["A", "D"], "D": ["B", "C"]}`
and `start = "A"`, the result is:

```python
["A", "B", "C", "D"]
```

With the line graph
`graph = {"1": ["2"], "2": ["1", "3"], "3": ["2", "4"], "4": ["3"]}` and
`start = "1"`, the result is:

```python
["1", "2", "3", "4"]
```

The examples above are also the visible test cases.
