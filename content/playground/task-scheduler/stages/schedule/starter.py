from playground_support import emit_event


def schedule(
    prereqs: dict[str, list[str]], priorities: dict[str, int]
) -> list[str]:
    """Return a priority topological schedule, or [] if a cycle blocks it."""
    # TODO: return [] when prereqs is empty.
    # TODO: track remaining prerequisites per task and dependents of each task.
    # TODO: push ready tasks as (-priority, task) onto a heapq, defaulting
    #       missing priorities to 0, and schedule the best ready task.
    # TODO: return [] when the ready queue empties before every task runs.
    # Emit trace events with the canonical graph keys plus pq, for example:
    # emit_event(
    #     "node_visited",
    #     ids=[task],
    #     changes={"visited": [...], "frontier": [...]},
    #     state={
    #         "visited": [...],
    #         "frontier": [...],
    #         "current": task,
    #         "edge": None,
    #         "pq": [[priority, task], ...],
    #     },
    #     explanation="...",
    # )
    raise NotImplementedError
