from collections import deque

from playground_support import emit_event


def dijkstra(graph: dict[str, dict[str, int]], start: str) -> dict[str, int]:
    if start not in graph:
        emit_event(
            "complete",
            ids=[],
            state={"visited": [], "frontier": [], "current": None, "edge": None},
            explanation=f"Start node {start!r} is not in the graph.",
        )
        return {}

    hops: dict[str, int] = {start: 0}
    visited: list[str] = []
    seen: set[str] = {start}
    queue: deque[str] = deque([start])

    def snapshot(
        current: str | None, edge: list[str] | None
    ) -> dict[str, object]:
        return {
            "visited": list(visited),
            "frontier": list(queue),
            "current": current,
            "edge": edge,
        }

    while queue:
        node = queue.popleft()
        visited.append(node)
        emit_event(
            "dequeue",
            ids=[node],
            changes={"visited": list(visited), "frontier": list(queue)},
            state=snapshot(node, None),
            explanation=f"Dequeue {node} in breadth-first order.",
        )
        for neighbor in graph.get(node, {}):
            emit_event(
                "edge_examined",
                ids=[node, neighbor],
                changes={"edge": [node, neighbor]},
                state=snapshot(node, [node, neighbor]),
                explanation=f"Examine edge {node} -> {neighbor}, ignoring its weight.",
            )
            if neighbor not in seen:
                seen.add(neighbor)
                hops[neighbor] = hops[node] + 1
                queue.append(neighbor)

    emit_event(
        "complete",
        ids=list(visited),
        changes={"frontier": []},
        state=snapshot(None, None),
        explanation=f"BFS hop count complete: reached {len(hops)} node(s).",
    )
    return hops
