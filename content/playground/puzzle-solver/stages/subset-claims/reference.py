from playground_support import emit_event


def subsets(items: list[str]) -> list[list[str]]:
    nodes: list[list[str]] = [["n0", "start"]]
    edges: list[list[str]] = []
    path: list[str] = ["n0"]
    pruned: list[str] = []
    solutions: list[str] = []
    output: list[list[str]] = []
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

    def dfs(index: int, chosen: list[str]) -> None:
        nonlocal next_id
        if index == len(items):
            label = label_for(chosen)
            output.append(list(chosen))
            solutions.append(label)
            emit_event(
                "solution",
                ids=[path[-1]],
                changes={"subset": label},
                state=snapshot(),
                explanation=f"Reached the end of the items with subset {label}.",
            )
            return

        item = items[index]
        branches = (
            ("exclude", f"skip {item}"),
            ("include", f"take {item}"),
        )
        for choice, node_label in branches:
            child_id = f"n{next_id}"
            next_id += 1
            nodes.append([child_id, node_label])
            edges.append([path[-1], child_id, choice])
            path.append(child_id)
            if choice == "include":
                chosen.append(item)
            emit_event(
                "decide",
                ids=[child_id],
                changes={"choice": choice, "item": item},
                state=snapshot(),
                explanation=f"{choice.capitalize()} item {item!r}.",
            )
            dfs(index + 1, chosen)
            if choice == "include":
                chosen.pop()
            path.pop()
            emit_event(
                "backtrack",
                ids=[path[-1]],
                changes={"from": child_id},
                state=snapshot(),
                explanation=f"Backtrack from {node_label!r} to its parent.",
            )

    dfs(0, [])
    path.pop()
    emit_event(
        "complete",
        ids=["n0"],
        state=snapshot(),
        explanation=f"Subset search finished with {len(solutions)} subset(s).",
    )
    return output
