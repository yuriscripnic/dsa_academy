from playground_support import emit_event


def bfs(graph: dict[str, list[str]], start: str) -> list[str]:
    """Return reachable nodes from start in breadth-first visit order."""
    # TODO: return [] when start is missing from graph.
    # TODO: use a queue for the frontier and a set for discovered nodes.
    # TODO: visit nodes in dequeued order and explore neighbors in adjacency-list order.
    # Emit trace events with the canonical state keys, for example:
    # emit_event(
    #     "dequeue",
    #     ids=[node],
    #     changes={"visited": [...], "frontier": [...]},
    #     state={"visited": [...], "frontier": [...], "current": node, "edge": None},
    #     explanation="...",
    # )
    raise NotImplementedError
