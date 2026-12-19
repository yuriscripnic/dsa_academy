def build_adjacency(connections: list[list[str]]) -> dict[str, list[str]]:
    adjacency: dict[str, set[str]] = {}
    for a, b in connections:
        adjacency.setdefault(a, set())
        adjacency.setdefault(b, set())
        if a != b:
            adjacency[a].add(b)
            adjacency[b].add(a)
    return {
        node: sorted(neighbors)
        for node, neighbors in sorted(adjacency.items())
    }
