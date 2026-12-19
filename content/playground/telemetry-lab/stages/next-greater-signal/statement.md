# Next Greater Signal

Given `readings`, a list of integer sensor readings, return a list of the same
length where each position holds the first strictly greater reading to its
right, or `-1` when no later reading is greater. An empty list returns `[]`.

## Rules

- The next greater reading is the nearest position to the right with a value
  strictly larger than the current value.
- Equal values do not count as greater.
- If no greater reading exists to the right, use `-1`.
- Empty input returns `[]`.

## Trace state

Keep a monotonic stack of indices whose readings are still waiting for a
greater value. When a new reading arrives, pop every waiting index whose
reading is smaller and record the new reading as its answer, then push the new
index. Emit `push`, `pop`, and `complete` events whose `state` carries `stack`
(bottom first, top last, containing the pending reading values), `current` (the
reading being processed, or `null`), and `popped` (the resolved reading just
removed, or `null`).

## Examples

With `readings = [1, 2, 3]`, the result is:

```python
[2, 3, -1]
```

With `readings = [4, 4, 5]`, the result is:

```python
[5, 5, -1]
```

The examples above are also the visible test cases.
