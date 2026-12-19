from playground_support import emit_event


def dfs(graph: dict[str, list[str]], start: str) -> list[str]:
    if start not in graph:
        emit_event(
            "complete",
            ids=[],
            state={"visited": [], "frontier": [], "current": None, "edge": None},
            explanation=f"Start node {start!r} is not in the graph.",
        )
        return []

    visited: list[str] = []
    seen: set[str] = set()
    active: list[str] = []

    def visit(node: str) -> None:
        seen.add(node)
        active.append(node)
        visited.append(node)
        emit_event(
            "push",
            ids=[node],
            changes={"visited": list(visited), "frontier": list(active)},
            state={
                "visited": list(visited),
                "frontier": list(active),
                "current": node,
                "edge": None,
            },
            explanation=f"Enter {node} and record it in preorder.",
        )
        emit_event(
            "node_visited",
            ids=[node],
            state={
                "visited": list(visited),
                "frontier": list(active),
                "current": node,
                "edge": None,
            },
            explanation=f"Visit {node} at depth-first position {len(visited)}.",
        )
        for neighbor in graph.get(node, []):
            emit_event(
                "edge_examined",
                ids=[node, neighbor],
                state={
                    "visited": list(visited),
                    "frontier": list(active),
                    "current": node,
                    "edge": [node, neighbor],
                },
                explanation=f"Examine edge {node} -> {neighbor}.",
            )
            if neighbor not in seen:
                visit(neighbor)
        active.pop()
        emit_event(
            "pop",
            ids=[node],
            changes={"frontier": list(active)},
            state={
                "visited": list(visited),
                "frontier": list(active),
                "current": node,
                "edge": None,
            },
            explanation=f"Finish {node} and backtrack.",
        )

    visit(start)
    emit_event(
        "complete",
        ids=list(visited),
        changes={"visited": list(visited), "frontier": []},
        state={"visited": list(visited), "frontier": [], "current": None, "edge": None},
        explanation=f"Depth-first search complete: visited {len(visited)} node(s).",
    )
    return visited
