from playground_support import emit_event


def dfs(graph: dict[str, list[str]], start: str) -> list[str]:
    """Return reachable nodes from start in depth-first preorder."""
    # TODO: return [] when start is missing from graph.
    # TODO: visit neighbors in adjacency-list order, recording nodes on entry.
    # TODO: track visited nodes with a set so cycles terminate.
    # Emit trace events with the canonical state keys, for example:
    # emit_event(
    #     "push",
    #     ids=[node],
    #     changes={"visited": [...], "frontier": [...]},
    #     state={"visited": [...], "frontier": [...], "current": node, "edge": None},
    #     explanation="...",
    # )
    raise NotImplementedError
