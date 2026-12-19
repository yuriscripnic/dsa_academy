# Window Maximum

Given `values` and a window `width`, return the maximum of every contiguous
window of length `width`, in left-to-right order. Return `[]` when `width <= 0`
or `width > len(values)`.

## Rules

- Each window covers `width` consecutive elements.
- The result contains one maximum per window, from the leftmost window to the
  rightmost.
- Maintain a monotonic deque of indices whose values are decreasing from front
  to back. Indices that fall outside the window leave from the front, and a new
  value evicts smaller or equal values from the back.
- If `width <= 0` or `width > len(values)`, return `[]`.

## Trace state

Emit `enqueue`, `dequeue`, `evict`, and `complete` events whose `state` carries
`queue` (front first, back last, containing the deque's reading values),
`current` (the value being processed, or `null`), and `dequeued` (the value just
removed from the deque, or `null`).

## Examples

With `values = [3, 1, 2, 5]` and `width = 2`, the result is:

```python
[3, 2, 5]
```

With `values = [4, 7, 1]` and `width = 3`, the result is:

```python
[7]
```

The examples above are also the visible test cases.
