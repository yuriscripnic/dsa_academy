from playground_support import emit_event


def next_greater(readings: list[int]) -> list[int]:
    """Return the next strictly greater reading to the right, or -1."""
    # TODO: return [] when readings is empty.
    # TODO: keep a monotonic stack of waiting indices; the emitted state.stack
    # holds the pending reading values, while the indices stay internal.
    # TODO: pop smaller readings when a larger reading arrives and record its value.
    # TODO: push each index after resolving the waiting stack entries.
    # Emit trace events with the canonical stack state keys, for example:
    # emit_event(
    #     "pop",
    #     ids=[2],
    #     changes={"resolved": 2},
    #     state={"stack": [3, 2], "current": 5, "popped": 2},
    #     explanation="...",
    # )
    raise NotImplementedError
