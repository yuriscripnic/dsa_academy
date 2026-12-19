def build_weighted_adjacency(connections: list[list]) -> dict[str, dict[str, int]]:
    adjacency: dict[str, dict[str, int]] = {}
    for source, target, weight in connections:
        adjacency.setdefault(source, {})
        adjacency.setdefault(target, {})
        if source == target:
            continue
        current = adjacency[source].get(target)
        if current is None or weight < current:
            adjacency[source][target] = weight
            adjacency[target][source] = weight
    return adjacency
