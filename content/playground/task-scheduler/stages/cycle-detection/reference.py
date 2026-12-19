from playground_support import emit_event


def find_cycle(prereqs: dict[str, list[str]]) -> list[str]:
    visited: list[str] = []
    active: list[str] = []
    mark: dict[str, str] = {}

    def snapshot(
        current: str | None, edge: list[str] | None
    ) -> dict[str, object]:
        return {
            "visited": list(visited),
            "frontier": list(active),
            "current": current,
            "edge": edge,
        }

    def visit(node: str) -> list[str] | None:
        mark[node] = "active"
        visited.append(node)
        active.append(node)
        emit_event(
            "node_visited",
            ids=[node],
            changes={"visited": list(visited), "frontier": list(active)},
            state=snapshot(node, None),
            explanation=f"Enter task {node!r} and mark it active.",
        )
        for neighbor in prereqs.get(node, []):
            emit_event(
                "edge_examined",
                ids=[node, neighbor],
                state=snapshot(node, [node, neighbor]),
                explanation=(
                    f"Examine dependency of {node!r} on {neighbor!r}."
                ),
            )
            state = mark.get(neighbor, "unvisited")
            if state == "active":
                start = active.index(neighbor)
                cycle = active[start:] + [neighbor]
                emit_event(
                    "cycle_found",
                    ids=list(cycle),
                    changes={"cycle": list(cycle)},
                    state=snapshot(node, [node, neighbor]),
                    explanation=(
                        f"Dependency edge {node} -> {neighbor} closes cycle "
                        f"{cycle}."
                    ),
                )
                return cycle
            if state == "unvisited":
                found = visit(neighbor)
                if found is not None:
                    return found
        active.pop()
        mark[node] = "done"
        return None

    for node in prereqs:
        if mark.get(node, "unvisited") == "unvisited":
            cycle = visit(node)
            if cycle is not None:
                active.clear()
                emit_event(
                    "complete",
                    ids=list(cycle),
                    changes={"visited": list(visited), "frontier": []},
                    state=snapshot(None, None),
                    explanation=f"Dependency cycle detected: {cycle}.",
                )
                return cycle

    emit_event(
        "complete",
        ids=[],
        changes={"visited": list(visited), "frontier": []},
        state=snapshot(None, None),
        explanation=(
            f"Dependency check complete: no cycle among "
            f"{len(visited)} task(s)."
        ),
    )
    return []
