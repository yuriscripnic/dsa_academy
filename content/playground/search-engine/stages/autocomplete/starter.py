from playground_support import emit_event


def autocomplete(words: list[str], prefix: str) -> list[str]:
    """Return every word starting with prefix, sorted alphabetically."""
    # TODO: build a trie from words, sharing paths for common prefixes.
    # TODO: return [] for an empty prefix or when no word matches.
    # TODO: follow prefix characters, then collect sorted matching words.
    # Emit trace events with the canonical tree state keys, for example:
    # emit_event(
    #     "prefix_step",
    #     ids=[node_id],
    #     changes={"matched": node_id},
    #     state={
    #         "tree_nodes": [[node_id, char], ...],
    #         "tree_edges": [[parent, child, char], ...],
    #         "matches": [...],
    #         "current": node_id,
    #     },
    #     explanation="...",
    # )
    raise NotImplementedError
