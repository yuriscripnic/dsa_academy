from playground_support import emit_event


def count_n_queens(size: int) -> int:
    nodes: list[list[str]] = [["root", "start"]]
    edges: list[list[str]] = []
    path: list[str] = ["root"]
    pruned: list[str] = []
    solutions: list[str] = []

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

    if size < 0:
        path.pop()
        emit_event(
            "complete",
            ids=[],
            state=snapshot(),
            explanation="A negative board size has no arrangements.",
        )
        return 0

    def search(
        row: int,
        columns: set[int],
        diagonals_down: set[int],
        diagonals_up: set[int],
        chain: list[str],
    ) -> int:
        if row == size:
            label = "-".join(chain)
            solutions.append(label)
            emit_event(
                "solution",
                ids=[path[-1]],
                changes={"solution": label},
                state=snapshot(),
                explanation=f"Complete non-attacking placement {label!r}.",
            )
            return 1

        total = 0
        for col in range(size):
            if (
                col in columns
                or row - col in diagonals_down
                or row + col in diagonals_up
            ):
                continue
            node_id = f"r{row}c{col}"
            nodes.append([node_id, node_id])
            edges.append([path[-1], node_id, f"c{col}"])
            path.append(node_id)
            chain.append(node_id)
            emit_event(
                "decide",
                ids=[node_id],
                changes={"row": row, "col": col},
                state=snapshot(),
                explanation=f"Place a queen at row {row}, column {col}.",
            )
            found = search(
                row + 1,
                columns | {col},
                diagonals_down | {row - col},
                diagonals_up | {row + col},
                chain,
            )
            if found == 0:
                pruned.append(node_id)
            chain.pop()
            path.pop()
            emit_event(
                "backtrack",
                ids=[path[-1]],
                changes={"from": node_id, "found": found},
                state=snapshot(),
                explanation=(
                    f"Backtrack from {node_id}; "
                    f"subtree found {found} solution(s)."
                ),
            )
            total += found
        return total

    count = search(0, set(), set(), set(), [])
    path.pop()
    emit_event(
        "complete",
        ids=[],
        changes={"count": count},
        state=snapshot(),
        explanation=f"N-queens search finished with {count} solution(s).",
    )
    return count
