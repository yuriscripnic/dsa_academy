from playground_support import emit_event


def top_k(scores: dict[str, int], k: int) -> list[str]:
    processed: list[str] = []
    if k <= 0 or not scores:
        emit_event(
            "complete",
            ids=[],
            state={"visited": list(processed)},
            explanation="No documents to rank.",
        )
        return []

    for doc_id, score in scores.items():
        processed.append(doc_id)
        emit_event(
            "score_scanned",
            ids=[doc_id],
            changes={"score": score},
            state={"visited": list(processed)},
            explanation=f"Record score {score} for document {doc_id!r}.",
        )

    ranked = sorted(scores.items(), key=lambda item: (-item[1], item[0]))
    result = [doc_id for doc_id, _ in ranked[:k]]
    emit_event(
        "complete",
        ids=list(result),
        state={"visited": list(result)},
        explanation=f"Full sort selected top {len(result)} document(s).",
    )
    return result
