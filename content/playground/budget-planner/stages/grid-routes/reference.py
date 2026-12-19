from playground_support import emit_event


def count_routes(grid: list[list[int]]) -> int:
    rows = len(grid)
    cols = len(grid[0]) if rows else 0
    if rows == 0 or cols == 0:
        return 0

    dp = [[0] * cols for _ in range(rows)]
    for row in range(rows):
        for col in range(cols):
            deps: list[list[int]] = []
            if grid[row][col] == 1:
                dp[row][col] = 0
                note = "Blocked cell stays at 0."
            elif row == 0 and col == 0:
                dp[row][col] = 1
                note = "The open start cell holds one empty route."
            else:
                total = 0
                if row > 0:
                    total += dp[row - 1][col]
                    deps.append([row - 1, col])
                if col > 0:
                    total += dp[row][col - 1]
                    deps.append([row, col - 1])
                dp[row][col] = total
                note = "Add routes arriving from above and from the left."
            emit_event(
                "step",
                ids=[f"{row},{col}"],
                changes={"cell": [row, col], "value": dp[row][col]},
                state={
                    "table": [row_values[:] for row_values in dp],
                    "current": [row, col],
                    "deps": deps,
                },
                explanation=note,
            )
    return dp[rows - 1][cols - 1]
