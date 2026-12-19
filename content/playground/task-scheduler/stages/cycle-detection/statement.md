# Dependency Cycle Detection

You are given `prereqs`, a mapping from each task to the tasks that must run
before it. Treat each listed prerequisite as a dependency edge from the task to
that prerequisite. Return one dependency cycle as a path that starts and ends
on the same task, or `[]` when the dependencies are acyclic.

## Rules

- Run depth-first search starting from tasks in dictionary insertion order,
  following each task's prerequisites in list order.
- When a dependency edge leads back to a task that is still on the current
  DFS path, return the cycle formed by that path segment plus the repeated
  task, for example `["a", "b", "a"]`.
- A task that lists itself as a prerequisite has a self-loop cycle `["a", "a"]`.
- Return `[]` when no cycle exists, including for an empty mapping.
- The graph view draws dependency edges as plain lines; it does not show
  arrowheads, so use `edge` state to follow the direction being examined.

## Trace state

Emit `node_visited` when entering a task, `edge_examined` before following or
checking each dependency, `cycle_found` when a back edge closes a cycle, and
`complete` at the end. Every event's `state` carries `visited` (tasks entered
so far), `frontier` (the active DFS path), `current` (the task being processed
or `null`), and `edge` (`[task, prerequisite]` or `null`).

## Examples

With `prereqs = {"a": [], "b": ["a"]}`, there is no cycle, so the result is:

```python
[]
```

With `prereqs = {"a": ["a"]}`, task `a` depends on itself, so the result is:

```python
["a", "a"]
```

The examples above are also the visible test cases.
