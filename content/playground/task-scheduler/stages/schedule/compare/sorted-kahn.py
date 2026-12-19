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

    ready: list[str] = []
    scheduled: list[str] = []

    def order_key(task: str) -> tuple[int, str]:
        return (-priorities.get(task, 0), task)

    def ordered_ready() -> list[tuple[int, str]]:
        return [order_key(task) for task in sorted(ready, key=order_key)]

    def snapshot(
        current: str | None, edge: list[str] | None
    ) -> dict[str, object]:
        ordered = ordered_ready()
        return {
            "visited": list(scheduled),
            "frontier": [task for _, task in ordered],
            "current": current,
            "edge": edge,
            "pq": [[-neg_priority, task] for neg_priority, task in ordered],
        }

    def add_ready(task: str, edge: list[str] | None) -> None:
        ready.append(task)
        ordered = ordered_ready()
        emit_event(
            "ready_added",
            ids=[task],
            changes={
                "frontier": [name for _, name in ordered],
                "pq": [
                    [-neg_priority, name]
                    for neg_priority, name in ordered
                ],
            },
            state=snapshot(None, edge),
            explanation=(
                f"Add ready task {task!r} with priority "
                f"{priorities.get(task, 0)}."
            ),
        )

    for task in tasks:
        if not remaining[task]:
            add_ready(task, None)

    while ready:
        task = sorted(ready, key=order_key)[0]
        ready.remove(task)
        scheduled.append(task)
        emit_event(
            "node_visited",
            ids=[task],
            changes={"visited": list(scheduled)},
            state=snapshot(task, None),
            explanation=(
                f"Scan the ready list and schedule {task!r} at position "
                f"{len(scheduled)}."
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
                add_ready(dependent, [task, dependent])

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
