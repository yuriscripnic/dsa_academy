from playground_support import emit_event


def min_climb_cost(costs: list[int]) -> int:
    """Return the minimum total cost to climb past the last step."""
    # TODO: return 0 when costs is empty.
    # TODO: create a 1-D table with one cell per step.
    # TODO: fill the first two cells with their own step costs.
    # TODO: for each later step, add its cost to the cheaper of the two
    #       previous cells and record the coordinates read.
    # TODO: return the smaller of the last two cells, or 0 when there is only
    #       one step.
    # Emit one "step" event per filled cell as a single-row dp_table, for example:
    # emit_event(
    #     "step",
    #     ids=["0,2"],
    #     changes={"cell": [0, 2], "value": 30},
    #     state={"table": [[10, 15, 30]], "current": [0, 2], "deps": [[0, 1], [0, 0]]},
    #     explanation="...",
    # )
    raise NotImplementedError
