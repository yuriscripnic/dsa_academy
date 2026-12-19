import heapq

from playground_support import emit_event


def order_tasks(tasks: dict[str, int]) -> list[str]:
    if not tasks:
        emit_event(
            "complete",
            ids=[],
            state={"heap": [], "popped": None},
            explanation="No tasks to schedule.",
        )
        return []

    heap: list[tuple[int, str]] = []
    for name, priority in tasks.items():
        heapq.heappush(heap, (-priority, name))
        emit_event(
            "heap_push",
            ids=[name],
            changes={"pushed": name},
            state={
                "heap": [[neg, task] for neg, task in heap],
                "popped": None,
            },
            explanation=f"Push task {name!r} with priority {priority}.",
        )

    order: list[str] = []
    while heap:
        neg_priority, name = heapq.heappop(heap)
        order.append(name)
        emit_event(
            "heap_pop",
            ids=[name],
            changes={"popped": name},
            state={
                "heap": [[neg, task] for neg, task in heap],
                "popped": name,
            },
            explanation=(
                f"Pop task {name!r} with priority {-neg_priority}."
            ),
        )

    emit_event(
        "complete",
        ids=list(order),
        state={"heap": [], "popped": None},
        explanation=f"Scheduled {len(order)} task(s) in dispatch order.",
    )
    return order
