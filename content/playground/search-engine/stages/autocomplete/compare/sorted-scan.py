from bisect import bisect_left

from playground_support import emit_event


def autocomplete(words: list[str], prefix: str) -> list[str]:
    ordered = sorted({word for word in words if word})
    scanned: list[str] = []
    if not prefix:
        emit_event(
            "complete",
            ids=[],
            state={"visited": list(scanned)},
            explanation="Empty prefix matches no words.",
        )
        return []

    found: list[str] = []
    index = bisect_left(ordered, prefix)
    while index < len(ordered):
        word = ordered[index]
        scanned.append(word)
        matched = word.startswith(prefix)
        if matched:
            found.append(word)
        emit_event(
            "word_scanned",
            ids=[word],
            changes={"word": word, "matched": matched},
            state={"visited": list(scanned)},
            explanation=(
                f"Scan word {word!r}: "
                f"{'matches' if matched else 'ends the range for'} "
                f"prefix {prefix!r}."
            ),
        )
        if not matched:
            break
        index += 1

    emit_event(
        "complete",
        ids=list(found),
        state={"visited": list(scanned)},
        explanation=(
            f"Sorted scan found {len(found)} word(s) for prefix {prefix!r}."
        ),
    )
    return found
