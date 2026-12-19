import heapq

from playground_support import emit_event


def schedule(
    prereqs: dict[str, list[str]], priorities: dict[str, int]
) -> list[str]:
    tasks: list[str] = []
    seen_tasks: set[str] = set()
    for task in prereqs:
        if task not in seen_tasks:
            seen_tasks.add(task)
            tasks.append(task)
    for task in prereqs:
        for prereq in prereqs.get(task, []):
            if prereq not in seen_tasks:
                seen_tasks.add(prereq)
                tasks.append(prereq)
    if not tasks:
        emit_event(
            "complete",
            ids=[],
            state={
                "visited": [],
                "frontier": [],
                "current": None,
                "edge": None,
                "pq": [],
            },
            explanation="No tasks to schedule.",
        )
        return []

    remaining = {task: set(prereqs.get(task, [])) for task in tasks}
    dependents: dict[str, list[str]] = {task: [] for task in tasks}
    for task in tasks:
        added: set[str] = set()
        for prereq in prereqs.get(task, []):
            if prereq in added:
                continue
            added.add(prereq)
            dependents.setdefault(prereq, []).append(task)

    ready: list[tuple[int, str]] = []
    scheduled: list[str] = []

    def snapshot(
        current: str | None, edge: list[str] | None
    ) -> dict[str, object]:
        return {
            "visited": list(scheduled),
            "frontier": [task for _, task in ready],
            "current": current,
            "edge": edge,
            "pq": [[-neg_priority, task] for neg_priority, task in ready],
        }

    def push(task: str, edge: list[str] | None) -> None:
        priority = priorities.get(task, 0)
        heapq.heappush(ready, (-priority, task))
        emit_event(
            "heap_push",
            ids=[task],
            changes={
                "frontier": [item for _, item in ready],
                "pq": [[-neg, item] for neg, item in ready],
            },
            state=snapshot(None, edge),
            explanation=(
                f"Push ready task {task!r} with priority {priority}."
            ),
        )

    for task in tasks:
        if not remaining[task]:
            push(task, None)

    while ready:
        neg_priority, task = heapq.heappop(ready)
        scheduled.append(task)
        emit_event(
            "heap_pop",
            ids=[task],
            changes={"visited": list(scheduled)},
            state=snapshot(task, None),
            explanation=(
                f"Pop ready task {task!r} with priority {-neg_priority}."
            ),
        )
        emit_event(
            "node_visited",
            ids=[task],
            changes={"visited": list(scheduled)},
            state=snapshot(task, None),
            explanation=(
                f"Schedule {task!r} at position {len(scheduled)}."
            ),
        )
        for dependent in dependents.get(task, []):
            if task not in remaining.get(dependent, set()):
                continue
            emit_event(
                "edge_examined",
                ids=[task, dependent],
                state=snapshot(task, [task, dependent]),
                explanation=(
                    f"Task {task!r} satisfies a prerequisite of {dependent!r}."
                ),
            )
            remaining[dependent].discard(task)
            if not remaining[dependent]:
                push(dependent, [task, dependent])

    if len(scheduled) < len(tasks):
        emit_event(
            "complete",
            ids=[],
            changes={"visited": list(scheduled), "frontier": []},
            state=snapshot(None, None),
            explanation=(
                f"Dependency cycle blocks {len(tasks) - len(scheduled)} "
                f"task(s); no complete schedule exists."
            ),
        )
        return []

    emit_event(
        "complete",
        ids=list(scheduled),
        changes={"visited": list(scheduled), "frontier": []},
        state=snapshot(None, None),
        explanation=f"Scheduled {len(scheduled)} task(s).",
    )
    return scheduled
