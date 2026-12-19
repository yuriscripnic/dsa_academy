from playground_support import emit_event


def count_routes(grid: list[list[int]]) -> int:
    """Return the number of right/down routes from the top-left to the bottom-right cell."""
    # TODO: return 0 when the grid has no rows or no columns.
    # TODO: create a zero-filled DP table with the same shape as grid.
    # TODO: fill cells in row-major order; keep blocked cells at 0 and set the
    #       open top-left cell to 1.
    # TODO: for every other open cell, sum the already-filled upper and left
    #       neighbors and record the coordinates that were read.
    # TODO: return the bottom-right table entry.
    # Emit one "step" event per filled cell with the canonical dp_table state keys, for example:
    # emit_event(
    #     "step",
    #     ids=["0,1"],
    #     changes={"cell": [0, 1], "value": 1},
    #     state={"table": [[1, 1], [0, 0]], "current": [0, 1], "deps": [[0, 0]]},
    #     explanation="...",
    # )
    raise NotImplementedError
