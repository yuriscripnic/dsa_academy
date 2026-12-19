from playground_support import emit_event


def max_value(items: list[list[int]], budget: int) -> int:
    if budget <= 0 or not items:
        return 0

    count = len(items)
    dp = [[0] * (budget + 1) for _ in range(count + 1)]
    for i in range(count + 1):
        for capacity in range(budget + 1):
            deps: list[list[int]] = []
            if i == 0 or capacity == 0:
                dp[i][capacity] = 0
                note = "Base cell: no items or no capacity gives value 0."
            else:
                cost, value = items[i - 1]
                best = dp[i - 1][capacity]
                deps.append([i - 1, capacity])
                note = "Skip the item and keep the previous-row value."
                if cost <= capacity:
                    candidate = dp[i - 1][capacity - cost] + value
                    deps.append([i - 1, capacity - cost])
                    if candidate > best:
                        best = candidate
                        note = (
                            "Taking the item plus the remaining capacity is "
                            "worth more than skipping it."
                        )
                    else:
                        note = (
                            "Compare skipping with taking the item; skipping "
                            "is at least as good."
                        )
                dp[i][capacity] = best
            emit_event(
                "step",
                ids=[f"{i},{capacity}"],
                changes={"cell": [i, capacity], "value": dp[i][capacity]},
                state={
                    "table": [row_values[:] for row_values in dp],
                    "current": [i, capacity],
                    "deps": deps,
                },
                explanation=note,
            )
    return dp[count][budget]
