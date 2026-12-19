from playground_support import emit_event


def autocomplete(words: list[str], prefix: str) -> list[str]:
    node_ids = ["t"]
    labels = ["*"]
    children: list[dict[str, int]] = [{}]
    terminal = [False]
    edges: list[list[str]] = []

    def snapshot(
        current_id: str | None, matches: list[str]
    ) -> dict[str, object]:
        return {
            "tree_nodes": [
                [node_id, label]
                for node_id, label in zip(node_ids, labels, strict=True)
            ],
            "tree_edges": [
                [parent, child, label] for parent, child, label in edges
            ],
            "matches": list(matches),
            "current": current_id,
        }

    for word in words:
        if not word:
            continue
        node = 0
        for char in word:
            next_node = children[node].get(char)
            if next_node is None:
                next_node = len(node_ids)
                node_ids.append(f"t{next_node}")
                labels.append(char)
                children.append({})
                terminal.append(False)
                children[node][char] = next_node
                edges.append([node_ids[node], node_ids[next_node], char])
                emit_event(
                    "node_added",
                    ids=[node_ids[next_node]],
                    changes={"char": char},
                    state=snapshot(node_ids[next_node], []),
                    explanation=(
                        f"Insert {char!r} under node {node_ids[node]}."
                    ),
                )
            node = next_node
        terminal[node] = True

    if not prefix:
        emit_event(
            "complete",
            ids=[],
            state=snapshot(None, []),
            explanation="Empty prefix matches no words.",
        )
        return []

    node = 0
    matched: list[str] = []
    for char in prefix:
        next_node = children[node].get(char)
        if next_node is None:
            emit_event(
                "prefix_miss",
                ids=[],
                changes={"missing": char},
                state=snapshot(None, matched),
                explanation=(
                    f"No node for character {char!r}; prefix {prefix!r} "
                    "matches no words."
                ),
            )
            emit_event(
                "complete",
                ids=[],
                state=snapshot(None, matched),
                explanation=f"No words begin with prefix {prefix!r}.",
            )
            return []
        node = next_node
        matched.append(node_ids[node])
        emit_event(
            "prefix_step",
            ids=[node_ids[node]],
            changes={"matched": node_ids[node]},
            state=snapshot(node_ids[node], matched),
            explanation=(
                f"Follow character {char!r} to node {node_ids[node]}."
            ),
        )

    found: list[str] = []

    def collect(index: int, built: str, path_ids: list[str]) -> None:
        leaf_id = node_ids[index]
        if terminal[index]:
            found.append(built)
            for path_id in path_ids + [leaf_id]:
                if path_id not in matched:
                    matched.append(path_id)
            emit_event(
                "word_matched",
                ids=[leaf_id],
                changes={"word": built},
                state=snapshot(leaf_id, matched),
                explanation=f"Found word {built!r} at node {leaf_id}.",
            )
        for char in sorted(children[index]):
            child = children[index][char]
            collect(child, built + char, path_ids + [node_ids[child]])

    collect(node, prefix, [])
    found.sort()
    emit_event(
        "complete",
        ids=list(matched),
        state=snapshot(None, matched),
        explanation=(
            f"Autocomplete complete: {len(found)} word(s) match "
            f"prefix {prefix!r}."
        ),
    )
    return found
