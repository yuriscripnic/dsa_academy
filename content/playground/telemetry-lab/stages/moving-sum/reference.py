from collections import deque

from playground_support import emit_event


def moving_sum(values: list[int], width: int) -> list[int]:
    n = len(values)
    if width <= 0 or width > n:
        emit_event(
            "complete",
            ids=[],
            state={"queue": [], "current": None, "dequeued": None},
            explanation="Width does not describe a valid window.",
        )
        return []

    result: list[int] = []
    queue: deque[int] = deque()
    total = 0
    for i, value in enumerate(values):
        queue.append(value)
        total += value
        emit_event(
            "enqueue",
            ids=[i],
            changes={"enqueued": i},
            state={
                "queue": list(queue),
                "current": value,
                "dequeued": None,
            },
            explanation=f"Enqueue {value}; the running sum is {total}.",
        )
        if len(queue) > width:
            removed = queue.popleft()
            total -= removed
            emit_event(
                "dequeue",
                ids=[str(removed)],
                changes={"dequeued": removed},
                state={
                    "queue": list(queue),
                    "current": value,
                    "dequeued": removed,
                },
                explanation=(
                    f"Dequeue {removed} as it leaves the window; the running "
                    f"sum is {total}."
                ),
            )
        if i >= width - 1:
            result.append(total)

    emit_event(
        "complete",
        ids=[],
        state={
            "queue": list(queue),
            "current": None,
            "dequeued": None,
        },
        explanation=f"Moving sum complete for {len(result)} window(s).",
    )
    return result
