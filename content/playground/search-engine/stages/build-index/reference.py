import re


def build_index(docs: dict[str, str]) -> dict[str, list[str]]:
    postings: dict[str, set[str]] = {}
    for doc_id, text in docs.items():
        for token in re.findall(r"[a-z0-9]+", text.lower()):
            postings.setdefault(token, set()).add(doc_id)
    return {
        term: sorted(doc_ids)
        for term, doc_ids in sorted(postings.items())
    }
