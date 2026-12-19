from collections import deque

from playground_support import emit_event


def bfs(graph: dict[str, list[str]], start: str) -> list[str]:
    if start not in graph:
        emit_event(
            "complete",
            ids=[],
            state={"visited": [], "frontier": [], "current": None, "edge": None},
            explanation=f"Start node {start!r} is not in the graph.",
        )
        return []

    visited: list[str] = []
    seen: set[str] = {start}
    queue: deque[str] = deque([start])
    frontier = list(queue)
    emit_event(
        "enqueue",
        ids=[start],
        changes={"frontier": frontier},
        state={"visited": [], "frontier": frontier, "current": None, "edge": None},
        explanation=f"Enqueue start node {start}.",
    )

    while queue:
        node = queue.popleft()
        visited.append(node)
        frontier = list(queue)
        emit_event(
            "dequeue",
            ids=[node],
            changes={"visited": list(visited), "frontier": frontier},
            state={
                "visited": list(visited),
                "frontier": frontier,
                "current": node,
                "edge": None,
            },
            explanation=f"Dequeue {node} and add it to the visit order.",
        )
        emit_event(
            "node_visited",
            ids=[node],
            state={
                "visited": list(visited),
                "frontier": frontier,
                "current": node,
                "edge": None,
            },
            explanation=f"Visit {node} at breadth-first position {len(visited)}.",
        )
        for neighbor in graph.get(node, []):
            emit_event(
                "edge_examined",
                ids=[node, neighbor],
                state={
                    "visited": list(visited),
                    "frontier": frontier,
                    "current": node,
                    "edge": [node, neighbor],
                },
                explanation=f"Examine edge {node} -> {neighbor}.",
            )
            if neighbor not in seen:
                seen.add(neighbor)
                queue.append(neighbor)
                frontier = list(queue)
                emit_event(
                    "enqueue",
                    ids=[neighbor],
                    changes={"frontier": frontier},
                    state={
                        "visited": list(visited),
                        "frontier": frontier,
                        "current": node,
                        "edge": [node, neighbor],
                    },
                    explanation=f"Enqueue unseen neighbor {neighbor}.",
                )

    emit_event(
        "complete",
        ids=list(visited),
        changes={"visited": list(visited), "frontier": []},
        state={"visited": list(visited), "frontier": [], "current": None, "edge": None},
        explanation=f"Breadth-first search complete: visited {len(visited)} node(s).",
    )
    return visited
