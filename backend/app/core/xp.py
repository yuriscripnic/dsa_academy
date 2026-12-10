"""XP awards and level thresholds."""

from dataclasses import dataclass
from math import isqrt

BASE_XP = 100
XP_BY_HINT_LEVEL = {0: 100, 1: 80, 2: 60, 3: 40, 4: 25, 5: 0}


@dataclass(frozen=True)
class LevelInfo:
    level: int
    xp_into_level: int
    xp_for_next: int
    next_level_at: int


def xp_for_hint_level(level: int) -> int:
    """Return the award for a first solve attributed to ``level`` (clamped to 0..5)."""
    return XP_BY_HINT_LEVEL.get(max(0, min(level, 5)), 0)


def level_info(total_xp: int) -> LevelInfo:
    total = max(0, total_xp)
    level = 1 + isqrt(total // 250)
    xp_into_level = total - 250 * (level - 1) ** 2
    next_level_at = 250 * level**2
    return LevelInfo(
        level=level,
        xp_into_level=xp_into_level,
        xp_for_next=next_level_at - total,
        next_level_at=next_level_at,
    )
