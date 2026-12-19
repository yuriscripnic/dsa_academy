from playground_support import emit_event


def sliding_window_max(values: list[int], width: int) -> list[int]:
    """Return the maximum of every contiguous window of the given width."""
    # TODO: return [] when width <= 0 or width > len(values).
    # TODO: keep a deque of indices with values decreasing from front to back.
    # TODO: release expired indices from the front and evict smaller values from the back.
    # TODO: append each index and record the front value once the window is full.
    # Emit trace events with the canonical queue state keys, for example:
    # emit_event(
    #     "evict",
    #     ids=[1],
    #     changes={"evicted": 1},
    #     state={"queue": [5, 2], "current": 5, "dequeued": 2},
    #     explanation="...",
    # )
    raise NotImplementedError
