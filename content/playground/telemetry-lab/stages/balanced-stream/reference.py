from playground_support import emit_event

OPENERS = "([{"
CLOSERS = {")": "(", "]": "[", "}": "{"}


def balanced_delimiters(stream: str) -> bool:
    stack: list[str] = []
    for char in stream:
        if char in OPENERS:
            stack.append(char)
            emit_event(
                "push",
                ids=[char],
                changes={"pushed": char},
                state={"stack": list(stack), "current": char, "popped": None},
                explanation=f"Push opening {char!r} onto the stack.",
            )
        elif char in CLOSERS:
            expected = CLOSERS[char]
            if not stack or stack[-1] != expected:
                emit_event(
                    "reject",
                    ids=[char],
                    changes={"rejected": char},
                    state={"stack": list(stack), "current": char, "popped": None},
                    explanation=(
                        f"Closing {char!r} does not match the top of the stack."
                    ),
                )
                emit_event(
                    "complete",
                    ids=[],
                    state={"stack": list(stack), "current": None, "popped": None},
                    explanation="Stream is unbalanced.",
                )
                return False
            popped = stack.pop()
            emit_event(
                "pop",
                ids=[popped],
                changes={"popped": popped},
                state={"stack": list(stack), "current": char, "popped": popped},
                explanation=(
                    f"Closing {char!r} matches opening {popped!r}; pop it."
                ),
            )

    if stack:
        top = stack[-1]
        emit_event(
            "reject",
            ids=[top],
            changes={"rejected": top},
            state={"stack": list(stack), "current": None, "popped": None},
            explanation=(
                f"Opening {top!r} is still unclosed at the end of the stream."
            ),
        )
        emit_event(
            "complete",
            ids=[],
            state={"stack": list(stack), "current": None, "popped": None},
            explanation="Stream is unbalanced.",
        )
        return False

    emit_event(
        "complete",
        ids=[],
        state={"stack": [], "current": None, "popped": None},
        explanation="Stream is balanced.",
    )
    return True
