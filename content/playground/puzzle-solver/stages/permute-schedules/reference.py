from playground_support import emit_event


def permutations(items: list[str]) -> list[list[str]]:
    nodes: list[list[str]] = [["n0", "start"]]
    edges: list[list[str]] = []
    path: list[str] = ["n0"]
    pruned: list[str] = []
    solutions: list[str] = []
    output: list[list[str]] = []
    used = [False] * len(items)
    next_id = 1

    def snapshot() -> dict[str, object]:
        return {
            "tree_nodes": [[node_id, label] for node_id, label in nodes],
            "tree_edges": [
                [parent, child, label] for parent, child, label in edges
            ],
            "path": list(path),
            "pruned": list(pruned),
            "solutions": list(solutions),
        }

    def label_for(chosen: list[str]) -> str:
        return "[" + ", ".join(chosen) + "]"

    def dfs(chosen: list[str]) -> None:
        nonlocal next_id
        if len(chosen) == len(items):
            label = label_for(chosen)
            output.append(list(chosen))
            solutions.append(label)
            emit_event(
                "solution",
                ids=[path[-1]],
                changes={"ordering": label},
                state=snapshot(),
                explanation=f"All positions are filled with ordering {label}.",
            )
            return

        position = len(chosen)
        for index, item in enumerate(items):
            if used[index]:
                continue
            child_id = f"n{next_id}"
            next_id += 1
            used[index] = True
            nodes.append([child_id, f"pick {item}"])
            edges.append([path[-1], child_id, f"pos {position}"])
            path.append(child_id)
            chosen.append(item)
            emit_event(
                "decide",
                ids=[child_id],
                changes={"position": position, "item": item},
                state=snapshot(),
                explanation=f"Place item {item!r} at position {position}.",
            )
            dfs(chosen)
            chosen.pop()
            path.pop()
            used[index] = False
            emit_event(
                "backtrack",
                ids=[path[-1]],
                changes={"from": child_id},
                state=snapshot(),
                explanation=f"Undo item {item!r} at position {position}.",
            )

    dfs([])
    path.pop()
    emit_event(
        "complete",
        ids=["n0"],
        state=snapshot(),
        explanation=(
            f"Permutation search finished with {len(solutions)} ordering(s)."
        ),
    )
    return output
