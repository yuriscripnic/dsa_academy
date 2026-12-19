# Priority Task Queue

You are given `tasks`, a mapping from task name to an integer priority.
Return the task names in the order a priority queue would dispatch them.

## Rules

- A larger integer priority runs first.
- When two tasks share a priority, the alphabetically smaller task name runs
  first.
- Return every task exactly once.
- If `tasks` is empty, return `[]`.

## Trace state

Use Python's `heapq` with `(-priority, name)` entries so the smallest tuple is
the highest priority, with the task name breaking ties. Emit `heap_push`,
`heap_pop`, and `complete` events whose `state` carries `heap` and `popped`.
`heap` is the heap as a list of `[-priority, task]` pairs in actual heap-array
order, and `popped` is the task name just removed or `null`.

## Examples

With `tasks = {"email": 1, "backup": 3}`, the result is:

```python
["backup", "email"]
```

With `tasks = {"b": 2, "a": 2}`, the result is:

```python
["a", "b"]
```

The examples above are also the visible test cases.
