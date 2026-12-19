from playground_support import emit_event


def linear_search(docs: dict[str, str], term: str) -> list[str]:
    needle = term.lower()
    scanned: list[str] = []
    if not needle:
        emit_event(
            "complete",
            ids=[],
            state={"visited": list(scanned)},
            explanation="Empty term matches no documents.",
        )
        return []

    matches: list[str] = []
    for doc_id, text in docs.items():
        scanned.append(doc_id)
        hit = needle in text.lower()
        if hit:
            matches.append(doc_id)
        emit_event(
            "doc_scanned",
            ids=[doc_id],
            changes={"matched": hit},
            state={"visited": list(scanned)},
            explanation=(
                f"Scan document {doc_id!r}: "
                f"{'match' if hit else 'no match'} for {needle!r}."
            ),
        )

    emit_event(
        "complete",
        ids=list(matches),
        state={"visited": list(scanned)},
        explanation=f"Linear scan found {len(matches)} document(s).",
    )
    return matches
