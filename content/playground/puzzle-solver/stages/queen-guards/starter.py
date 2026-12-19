from playground_support import emit_event


def count_n_queens(size: int) -> int:
    """Return the number of non-attacking placements of size queens."""
    # TODO: return 1 for an empty board and 0 for a negative size.
    # TODO: place one queen per row, trying columns in ascending order.
    # TODO: track occupied columns and diagonals so conflicts are skipped
    #       before recursing, and prune dead-end branches on the way back.
    # TODO: emit decide, backtrack, solution, and complete events whose state
    #       always carries full tree_nodes, tree_edges, path, pruned, and
    #       solutions snapshots.
    # Example event:
    # emit_event(
    #     "decide",
    #     ids=["r0c1"],
    #     changes={"row": 0, "col": 1},
    #     state={
    #         "tree_nodes": [["root", "start"], ["r0c1", "r0c1"]],
    #         "tree_edges": [["root", "r0c1", "c1"]],
    #         "path": ["root", "r0c1"],
    #         "pruned": [],
    #         "solutions": [],
    #     },
    #     explanation="...",
    # )
    raise NotImplementedError
