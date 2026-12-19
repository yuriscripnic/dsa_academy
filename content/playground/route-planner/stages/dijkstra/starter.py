import heapq

from playground_support import emit_event


def dijkstra(graph: dict[str, dict[str, int]], start: str) -> dict[str, int]:
    """Return the shortest distance from start to every reachable node."""
    # TODO: return {} (and emit a complete event) when start is not in graph.
    # TODO: keep dist, visited, and a heapq of (distance, counter, node) entries.
    # TODO: pop the smallest entry, skip stale entries, finalize the node, and
    #       relax its neighbors in adjacency-dict order.
    # Emit trace events with the canonical weighted-graph state keys:
    # emit_event(
    #     "heap_pop",
    #     ids=[node],
    #     changes={"visited": [...], "frontier": [...], "pq": [...]},
    #     state={
    #         "visited": [...],
    #         "frontier": [...],
    #         "dist": {...},
    #         "pq": [[distance, node], ...],
    #         "current": node,
    #         "edge": [u, v] or None,
    #     },
    #     explanation="...",
    # )
    raise NotImplementedError
