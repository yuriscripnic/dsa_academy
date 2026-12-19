from playground_support import emit_event


def balanced_delimiters(stream: str) -> bool:
    """Return True when every bracket in stream is correctly nested and closed."""
    # TODO: scan the stream and ignore characters that are not brackets.
    # TODO: push opening brackets onto a stack.
    # TODO: match each closing bracket against the top of the stack, rejecting mismatches.
    # TODO: return True only when the stack is empty at the end.
    # Emit trace events with the canonical stack state keys, for example:
    # emit_event(
    #     "push",
    #     ids=["["],
    #     changes={"pushed": "["},
    #     state={"stack": ["(", "["], "current": "[", "popped": None},
    #     explanation="...",
    # )
    raise NotImplementedError
