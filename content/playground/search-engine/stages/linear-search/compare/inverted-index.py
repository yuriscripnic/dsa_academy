import re

from playground_support import emit_event

TOKEN_RE = re.compile(r"[a-z0-9]+")


def linear_search(docs: dict[str, str], term: str) -> list[str]:
    needle = term.lower()
    indexed_terms: list[str] = []
    if not needle:
        emit_event(
            "complete",
            ids=[],
            state={"visited": list(indexed_terms)},
            explanation="Empty term matches no documents.",
        )
        return []

    index: dict[str, list[str]] = {}
    for doc_id, text in docs.items():
        doc_terms: list[str] = []
        for token in TOKEN_RE.findall(text.lower()):
            if token not in doc_terms:
                doc_terms.append(token)
        for token in doc_terms:
            if token not in index:
                index[token] = []
                indexed_terms.append(token)
            index[token].append(doc_id)
            emit_event(
                "index_term",
                ids=[doc_id],
                changes={"term": token, "docs": sorted(index[token])},
                state={"visited": list(indexed_terms)},
                explanation=(
                    f"Index term {token!r} from document {doc_id!r}."
                ),
            )

    result = sorted(index.get(needle, []))
    emit_event(
        "lookup",
        ids=list(result),
        changes={"term": needle, "matches": list(result)},
        state={"visited": list(result)},
        explanation=(
            f"Lookup {needle!r} in the inverted index: "
            f"{len(result)} document(s)."
        ),
    )
    return result
