# Priority Schedule

You are given `prereqs`, a mapping from each task to the tasks that must run
before it, and `priorities`, a mapping from task name to integer priority.
Return a valid execution order using Kahn's algorithm with a priority queue.

## Rules

- A task becomes ready once every prerequisite listed for it has already been
  scheduled.
- A task named only as a prerequisite is still part of the schedule; if it has
  no entry in `prereqs`, it has no prerequisites of its own.
- Among ready tasks, schedule the one with the largest integer priority.
- Break priority ties alphabetically by task name.
- A task missing from `priorities` has priority 0.
- If tasks remain unscheduled but no task is ready (a dependency cycle), return
  `[]`.
- If `prereqs` is empty, return `[]`.

## Trace state

Emit `heap_push` when a task enters the ready queue, `heap_pop` and
`node_visited` when a task is scheduled, `edge_examined` when a scheduled task
unlocks its dependents, and `complete` when the schedule ends. Every event's
`state` carries the graph keys `visited`, `frontier`, `current`, and `edge`,
plus `pq`. `visited` lists scheduled tasks in order, `frontier` lists task ids
currently in the ready queue, and `pq` is the ready heap as a list of
`[priority, task]` pairs in actual heap-array order.

## Examples

With `prereqs = {"b": ["a"], "c": ["b"]}` and `priorities = {"c": 5}`, the
result is:

```python
["a", "b", "c"]
```

With `prereqs = {"a": [], "b": [], "c": ["a", "b"]}` and
`priorities = {"a": 1, "b": 3}`, the result is:

```python
["b", "a", "c"]
```

The examples above are also the visible test cases.
