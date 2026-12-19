import heapq

from playground_support import emit_event


def shortest_path(
    graph: dict[str, dict[str, int]], start: str, goal: str
) -> list[str]:
    if start not in graph or goal not in graph:
        emit_event(
            "complete",
            ids=[],
            state={
                "visited": [],
                "frontier": [],
                "dist": {},
                "pq": [],
                "parent": {},
                "current": None,
                "edge": None,
            },
            explanation="Start or goal is missing from the graph.",
        )
        emit_event(
            "path_completed",
            ids=[],
            state={
                "visited": [],
                "frontier": [],
                "dist": {},
                "pq": [],
                "parent": {},
                "current": None,
                "edge": None,
                "path": [],
            },
            explanation="No path exists.",
        )
        return []

    dist: dict[str, int] = {start: 0}
    parent: dict[str, str | None] = {start: None}
    visited: list[str] = []
    heap: list[tuple[int, int, str]] = []
    counter = 0
    heapq.heappush(heap, (0, counter, start))
    counter += 1

    def snapshot(
        current: str | None, edge: list[str] | None
    ) -> dict[str, object]:
        return {
            "visited": list(visited),
            "frontier": [node for _, _, node in heap],
            "dist": dict(dist),
            "pq": [[distance, node] for distance, _, node in heap],
            "parent": dict(parent),
            "current": current,
            "edge": edge,
        }

    emit_event(
        "heap_push",
        ids=[start],
        changes={"frontier": [start], "pq": [[0, start]]},
        state=snapshot(None, None),
        explanation=f"Push start node {start} with distance 0.",
    )

    while heap:
        distance, _, node = heapq.heappop(heap)
        if node in visited:
            emit_event(
                "heap_pop",
                ids=[node],
                changes={
                    "frontier": [item[2] for item in heap],
                    "pq": [[item[0], item[2]] for item in heap],
                },
                state=snapshot(node, None),
                explanation=f"Skip stale heap entry for {node}.",
            )
            continue
        visited.append(node)
        emit_event(
            "heap_pop",
            ids=[node],
            changes={"visited": list(visited)},
            state=snapshot(node, None),
            explanation=f"Pop {node} with final distance {distance}.",
        )
        for neighbor, weight in graph.get(node, {}).items():
            emit_event(
                "edge_relaxed",
                ids=[node, neighbor],
                changes={"edge": [node, neighbor]},
                state=snapshot(node, [node, neighbor]),
                explanation=f"Relax edge {node} -> {neighbor} with weight {weight}.",
            )
            candidate = distance + weight
            if candidate < dist.get(neighbor, float("inf")):
                dist[neighbor] = candidate
                parent[neighbor] = node
                emit_event(
                    "dist_updated",
                    ids=[neighbor],
                    changes={"dist": dict(dist), "parent": dict(parent)},
                    state=snapshot(node, [node, neighbor]),
                    explanation=f"Distance to {neighbor} improves to {candidate} via {node}.",
                )
                heapq.heappush(heap, (candidate, counter, neighbor))
                counter += 1
                emit_event(
                    "heap_push",
                    ids=[neighbor],
                    changes={
                        "frontier": [item[2] for item in heap],
                        "pq": [[item[0], item[2]] for item in heap],
                    },
                    state=snapshot(node, [node, neighbor]),
                    explanation=f"Push {neighbor} with distance {candidate}.",
                )

    emit_event(
        "complete",
        ids=list(visited),
        changes={"frontier": [], "pq": []},
        state=snapshot(None, None),
        explanation=f"Shortest-path search complete: reached {len(dist)} node(s).",
    )

    path: list[str] = []
    if goal in dist:
        node: str | None = goal
        while node is not None:
            path.append(node)
            node = parent.get(node)
        path.reverse()

    final_state = snapshot(None, None)
    final_state["path"] = list(path)
    emit_event(
        "path_completed",
        ids=list(path),
        changes={"path": list(path)},
        state=final_state,
        explanation=(
            f"Reconstructed path from {start} to {goal}: {path}."
            if path
            else f"No path from {start} to {goal}."
        ),
    )
    return path
