from playground_support import emit_event


def permutations(items: list[str]) -> list[list[str]]:
    """Return every ordering of items in candidate order by position."""
    # TODO: decide which node id to use for the decision tree root.
    # TODO: fill positions left to right, trying unused items in input order.
    # TODO: mark and unmark items as used while the recursion unwinds.
    # TODO: emit decide, backtrack, solution, and complete events whose state
    #       always carries full tree_nodes, tree_edges, path, pruned, and
    #       solutions snapshots.
    # Example event:
    # emit_event(
    #     "decide",
    #     ids=["n1"],
    #     changes={"position": 0, "item": "a"},
    #     state={
    #         "tree_nodes": [["n0", "start"], ["n1", "pick a"]],
    #         "tree_edges": [["n0", "n1", "pos 0"]],
    #         "path": ["n0", "n1"],
    #         "pruned": [],
    #         "solutions": [],
    #     },
    #     explanation="...",
    # )
    raise NotImplementedError
