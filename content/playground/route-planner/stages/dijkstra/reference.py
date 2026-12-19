import heapq

from playground_support import emit_event


def dijkstra(graph: dict[str, dict[str, int]], start: str) -> dict[str, int]:
    if start not in graph:
        emit_event(
            "complete",
            ids=[],
            state={
                "visited": [],
                "frontier": [],
                "dist": {},
                "pq": [],
                "current": None,
                "edge": None,
            },
            explanation=f"Start node {start!r} is not in the graph.",
        )
        return {}

    dist: dict[str, int] = {start: 0}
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
                emit_event(
                    "dist_updated",
                    ids=[neighbor],
                    changes={"dist": dict(dist)},
                    state=snapshot(node, [node, neighbor]),
                    explanation=f"Distance to {neighbor} improves to {candidate}.",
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
        explanation=f"Dijkstra complete: reached {len(dist)} node(s).",
    )
    return dist
