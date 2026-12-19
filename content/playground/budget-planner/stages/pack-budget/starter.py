from playground_support import emit_event


def max_value(items: list[list[int]], budget: int) -> int:
    """Return the maximum total value of items whose combined cost fits budget."""
    # TODO: return 0 when budget <= 0 or items is empty.
    # TODO: build a DP table with one row per item prefix (including the empty
    #       prefix) and one column per capacity from 0 through budget.
    # TODO: leave base cells in row 0 and column 0 at 0.
    # TODO: for each other cell, compare skipping the current item with taking
    #       it when it fits, and record the previous-row cells read.
    # TODO: return the bottom-right entry.
    # Emit one "step" event per filled cell with the canonical dp_table state keys, for example:
    # emit_event(
    #     "step",
    #     ids=["1,2"],
    #     changes={"cell": [1, 2], "value": 3},
    #     state={
    #         "table": [[0, 0, 0], [0, 0, 3]],
    #         "current": [1, 2],
    #         "deps": [[0, 2], [0, 0]],
    #     },
    #     explanation="...",
    # )
    raise NotImplementedError
