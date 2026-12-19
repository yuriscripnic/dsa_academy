from playground_support import emit_event


def order_tasks(tasks: dict[str, int]) -> list[str]:
    """Return task names highest priority first, ties alphabetical."""
    # TODO: return [] when tasks is empty.
    # TODO: push (-priority, name) pairs from tasks.items() onto a heapq.
    # TODO: pop every entry and collect the task names in pop order.
    # Emit trace events with the canonical heap state keys, for example:
    # emit_event(
    #     "heap_push",
    #     ids=[name],
    #     changes={"pushed": name},
    #     state={"heap": [[-priority, name], ...], "popped": None},
    #     explanation="...",
    # )
    raise NotImplementedError
