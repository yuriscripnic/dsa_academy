def linear_search(docs: dict[str, str], term: str) -> list[str]:
    needle = term.lower()
    if not needle:
        return []
    return [
        doc_id
        for doc_id, text in docs.items()
        if needle in text.lower()
    ]
