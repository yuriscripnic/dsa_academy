from playground_support import emit_event


def subsets(items: list[str]) -> list[list[str]]:
    """Return every subset in exclude-then-include depth-first order."""
    # TODO: decide which node id to use for the decision tree root.
    # TODO: for each item in order, explore the exclude branch before the
    #       include branch while tracking the chosen items.
    # TODO: maintain the active node-id path and record each completed subset.
    # TODO: emit decide, backtrack, solution, and complete events whose state
    #       always carries full tree_nodes, tree_edges, path, pruned, and
    #       solutions snapshots.
    # Example event:
    # emit_event(
    #     "decide",
    #     ids=["n1"],
    #     changes={"choice": "exclude", "item": "a"},
    #     state={
    #         "tree_nodes": [["n0", "start"], ["n1", "skip a"]],
    #         "tree_edges": [["n0", "n1", "exclude"]],
    #         "path": ["n0", "n1"],
    #         "pruned": [],
    #         "solutions": [],
    #     },
    #     explanation="...",
    # )
    raise NotImplementedError
