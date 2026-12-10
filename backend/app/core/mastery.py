"""Mastery and hint-attribution rules."""

from collections.abc import Sequence
from datetime import datetime
from typing import Literal

MasteryState = Literal["in_progress", "solved_with_hints", "mastered"]


def attributed_hint_level(
    hints: Sequence[tuple[datetime, int]], last_pass_at: datetime | None
) -> int:
    """Highest hint level revealed since the previous passing submit."""
    relevant = [
        level
        for revealed_at, level in hints
        if last_pass_at is None or revealed_at > last_pass_at
    ]
    return max(relevant, default=0)


def mastery_state(best_solve_hint_level: int | None, has_pass: bool) -> MasteryState:
    if not has_pass or best_solve_hint_level is None:
        return "in_progress"
    return "mastered" if best_solve_hint_level == 0 else "solved_with_hints"
