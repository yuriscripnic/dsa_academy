from playground_support import emit_event


def top_k(scores: dict[str, int], k: int) -> list[str]:
    """Return the k highest-scoring document ids."""
    # TODO: return [] when k <= 0 or scores is empty.
    # TODO: push (-score, doc_id) onto a heapq while iterating through scores.
    # TODO: pop up to k entries and collect their document ids.
    # Emit trace events with the canonical heap state keys, for example:
    # emit_event(
    #     "heap_push",
    #     ids=[doc_id],
    #     changes={"pushed": doc_id},
    #     state={"heap": [[-score, doc_id], ...], "popped": None},
    #     explanation="...",
    # )
    raise NotImplementedError
