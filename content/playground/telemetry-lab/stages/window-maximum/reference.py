from collections import deque

from playground_support import emit_event


def sliding_window_max(values: list[int], width: int) -> list[int]:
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
    for i, value in enumerate(values):
        cutoff = i - width
        while queue and queue[0] <= cutoff:
            expired = queue.popleft()
            emit_event(
                "dequeue",
                ids=[expired],
                changes={"dequeued": expired},
                state={
                    "queue": [values[j] for j in queue],
                    "current": value,
                    "dequeued": values[expired],
                },
                explanation=(
                    f"Dequeue index {expired} ({values[expired]}) from the "
                    f"front; it has left the window."
                ),
            )
        while queue and values[queue[-1]] <= value:
            evicted = queue.pop()
            emit_event(
                "evict",
                ids=[evicted],
                changes={"evicted": evicted},
                state={
                    "queue": [values[j] for j in queue],
                    "current": value,
                    "dequeued": values[evicted],
                },
                explanation=(
                    f"Evict index {evicted} ({values[evicted]}) because "
                    f"{value} is at least as large."
                ),
            )
        queue.append(i)
        emit_event(
            "enqueue",
            ids=[i],
            changes={"enqueued": i},
            state={
                "queue": [values[j] for j in queue],
                "current": value,
                "dequeued": None,
            },
            explanation=f"Enqueue index {i} ({value}) at the back of the deque.",
        )
        if i >= width - 1:
            result.append(values[queue[0]])

    emit_event(
        "complete",
        ids=[],
        state={
            "queue": [values[j] for j in queue],
            "current": None,
            "dequeued": None,
        },
        explanation=f"Window maximum complete for {len(result)} window(s).",
    )
    return result
