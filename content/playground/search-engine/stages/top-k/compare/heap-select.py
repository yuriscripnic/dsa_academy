import heapq

from playground_support import emit_event


def top_k(scores: dict[str, int], k: int) -> list[str]:
    if k <= 0 or not scores:
        emit_event(
            "complete",
            ids=[],
            state={"heap": [], "popped": None},
            explanation="No documents to rank.",
        )
        return []

    heap: list[tuple[int, str]] = []
    for doc_id, score in scores.items():
        heapq.heappush(heap, (-score, doc_id))
        emit_event(
            "heap_push",
            ids=[doc_id],
            changes={"pushed": doc_id},
            state={
                "heap": [[value, name] for value, name in heap],
                "popped": None,
            },
            explanation=(
                f"Push document {doc_id!r} with score {score}."
            ),
        )

    result: list[str] = []
    for _ in range(min(k, len(heap))):
        neg_score, doc_id = heapq.heappop(heap)
        result.append(doc_id)
        emit_event(
            "heap_pop",
            ids=[doc_id],
            changes={"popped": doc_id},
            state={
                "heap": [[value, name] for value, name in heap],
                "popped": doc_id,
            },
            explanation=(
                f"Pop highest-ranked document {doc_id!r} "
                f"with score {-neg_score}."
            ),
        )

    emit_event(
        "complete",
        ids=list(result),
        state={
            "heap": [[value, name] for value, name in heap],
            "popped": None,
        },
        explanation=f"Top {len(result)} document(s) selected.",
    )
    return result
