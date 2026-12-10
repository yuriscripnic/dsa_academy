import pytest

from app.core.xp import level_info, xp_for_hint_level


@pytest.mark.parametrize("level,xp", [(0, 100), (1, 80), (2, 60), (3, 40), (4, 25), (5, 0)])
def test_xp_for_hint_level(level, xp):
    assert xp_for_hint_level(level) == xp


@pytest.mark.parametrize(
    "total,level,into,next_at",
    [
        (0, 1, 0, 250),
        (249, 1, 249, 250),
        (250, 2, 0, 1000),
        (999, 2, 749, 1000),
        (1000, 3, 0, 2250),
        (2250, 4, 0, 4000),
    ],
)
def test_level_info(total, level, into, next_at):
    info = level_info(total)
    assert (info.level, info.xp_into_level, info.next_level_at) == (level, into, next_at)
