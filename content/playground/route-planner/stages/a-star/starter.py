import heapq

from playground_support import emit_event


def a_star(
    graph: dict[str, dict[str, int]],
    start: str,
    goal: str,
    heuristic: dict[str, int],
) -> list[str]:
    """Return the minimum-weight route from start to goal, or [] if none exists."""
    # TODO: return [] (and finish with a path_completed event) when start or
    #       goal is missing from graph.
    # TODO: keep dist for g values, parent for the reconstructed route, visited
    #       for expanded nodes, and a heap of (f, counter, node) entries using
    #       heuristic.get(node, 0) and f = g + h.
    # TODO: pop the smallest f entry, skip stale entries, mark the node visited,
    #       and stop as soon as goal is popped.
    # TODO: relax neighbors in adjacency-dict order only when the new g is
    #       strictly smaller than the best known g for that neighbor.
    # TODO: rebuild the path by following parent from goal back to start, then
    #       reverse it (return [start] when start == goal and it exists).
    # Emit trace events with the canonical weighted-graph state keys plus dist,
    # pq, and parent:
    # emit_event(
    #     "heap_push",
    #     ids=[neighbor],
    #     changes={"frontier": [...], "pq": [[f, node], ...]},
    #     state={
    #         "visited": [...],
    #         "frontier": [...],
    #         "dist": {node: g, ...},
    #         "pq": [[f, node], ...],
    #         "parent": {node: prev or None, ...},
    #         "current": node,
    #         "edge": [node, neighbor] or None,
    #     },
    #     explanation="...",
    # )
    # Finish with:
    # emit_event("path_completed", ..., state={..., "path": path}, explanation="...")
    raise NotImplementedError
