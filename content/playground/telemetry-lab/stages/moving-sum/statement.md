# Moving Sum

Given `values` and a window `width`, return the sum of every contiguous window
of length `width`, in left-to-right order. Return `[]` when `width <= 0` or
`width > len(values)`.

## Rules

- Each window covers `width` consecutive elements.
- The result contains one sum per window, from the leftmost window to the
  rightmost.
- Keep a FIFO queue of at most `width` values and a running total: enqueue each
  new value, dequeue the oldest value once the window grows past `width`, and
  record the total for every complete window.
- If `width <= 0` or `width > len(values)`, return `[]`.

## Trace state

Emit `enqueue`, `dequeue`, and `complete` events whose `state` carries `queue`
(front first, back last, containing the values currently in the window),
`current` (the value being processed, or `null`), and `dequeued` (the value just
removed from the front, or `null`).

## Examples

With `values = [1, 2, 3]` and `width = 2`, the result is:

```python
[3, 5]
```

With `values = [4, 5, 6]` and `width = 3`, the result is:

```python
[15]
```

The examples above are also the visible test cases.
