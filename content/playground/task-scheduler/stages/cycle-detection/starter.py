from playground_support import emit_event


def find_cycle(prereqs: dict[str, list[str]]) -> list[str]:
    """Return one dependency cycle as a closed path, or [] if acyclic."""
    # TODO: return [] (and emit a complete event) when prereqs is empty.
    # TODO: track unvisited, active, and finished tasks while running DFS.
    # TODO: when an edge reaches an active task, return the active path slice
    #       from that task onward with the task appended again.
    # Emit trace events with the canonical graph state keys, for example:
    # emit_event(
    #     "edge_examined",
    #     ids=[node, neighbor],
    #     state={"visited": [...], "frontier": [...], "current": node, "edge": [node, neighbor]},
    #     explanation="...",
    # )
    raise NotImplementedError
