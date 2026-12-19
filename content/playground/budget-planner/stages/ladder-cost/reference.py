from playground_support import emit_event


def min_climb_cost(costs: list[int]) -> int:
    count = len(costs)
    if count == 0:
        return 0

    dp = [0] * count
    for i in range(count):
        deps: list[list[int]] = []
        if i < 2:
            dp[i] = costs[i]
            note = "Starting on either of the first two steps costs that step."
        else:
            deps.append([0, i - 1])
            deps.append([0, i - 2])
            dp[i] = costs[i] + min(dp[i - 1], dp[i - 2])
            note = "Add this step's cost to the cheaper of the previous two."
        emit_event(
            "step",
            ids=[f"0,{i}"],
            changes={"cell": [0, i], "value": dp[i]},
            state={
                "table": [dp[:]],
                "current": [0, i],
                "deps": deps,
            },
            explanation=note,
        )
    if count == 1:
        return 0
    return min(dp[count - 1], dp[count - 2])
