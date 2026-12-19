from playground_support import emit_event


def next_greater(readings: list[int]) -> list[int]:
    n = len(readings)
    result = [-1] * n
    stack: list[int] = []
    if n == 0:
        emit_event(
            "complete",
            ids=[],
            state={"stack": [], "current": None, "popped": None},
            explanation="No readings to scan.",
        )
        return result

    for i, value in enumerate(readings):
        while stack and readings[stack[-1]] < value:
            j = stack.pop()
            popped_value = readings[j]
            result[j] = value
            emit_event(
                "pop",
                ids=[j],
                changes={"resolved": j},
                state={
                    "stack": [readings[k] for k in stack],
                    "current": value,
                    "popped": popped_value,
                },
                explanation=(
                    f"Reading {value} is the next greater signal for position "
                    f"{j} ({popped_value}); pop it."
                ),
            )
        stack.append(i)
        emit_event(
            "push",
            ids=[i],
            changes={"pushed": i},
            state={
                "stack": [readings[k] for k in stack],
                "current": value,
                "popped": None,
            },
            explanation=f"Push position {i} with reading {value}.",
        )

    emit_event(
        "complete",
        ids=[],
        state={
            "stack": [readings[k] for k in stack],
            "current": None,
            "popped": None,
        },
        explanation=f"Next-greater scan complete for {n} reading(s).",
    )
    return result
