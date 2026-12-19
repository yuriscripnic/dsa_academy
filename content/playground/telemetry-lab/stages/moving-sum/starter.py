from playground_support import emit_event


def moving_sum(values: list[int], width: int) -> list[int]:
    """Return the sum of every contiguous window of the given width."""
    # TODO: return [] when width <= 0 or width > len(values).
    # TODO: keep the current window values in a FIFO queue and track a running total.
    # TODO: enqueue each value, then dequeue the oldest value once the window exceeds width.
    # TODO: record the running total once each full window is complete.
    # Emit trace events with the canonical queue state keys, for example:
    # emit_event(
    #     "enqueue",
    #     ids=[1],
    #     changes={"enqueued": 1},
    #     state={"queue": [2, 3], "current": 3, "dequeued": None},
    #     explanation="...",
    # )
    raise NotImplementedError
