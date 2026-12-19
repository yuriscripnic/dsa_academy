import heapq

from playground_support import emit_event


def shortest_path(
    graph: dict[str, dict[str, int]], start: str, goal: str
) -> list[str]:
    """Return the minimum-weight route from start to goal, or [] if none exists."""
    # TODO: return [] (and finish with a path_completed event) when start or goal is missing.
    # TODO: run Dijkstra's algorithm from start, recording parent[neighbor] = node on each improvement.
    # TODO: rebuild the path by following parent from goal back to start, then reverse it.
    # TODO: return [start] when start == goal and the node exists in graph.
    # Emit trace events with the canonical weighted-graph state keys plus parent:
    # emit_event(
    #     "dist_updated",
    #     ids=[neighbor],
    #     changes={"dist": {...}, "parent": {...}},
    #     state={
    #         "visited": [...],
    #         "frontier": [...],
    #         "dist": {...},
    #         "pq": [[distance, node], ...],
    #         "parent": {node: prev or None},
    #         "current": node,
    #         "edge": [node, neighbor] or None,
    #     },
    #     explanation="...",
    # )
    # Finish with:
    # emit_event("path_completed", ..., state={..., "path": path}, explanation="...")
    raise NotImplementedError
