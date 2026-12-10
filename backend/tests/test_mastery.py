from datetime import UTC, datetime

from app.core.mastery import attributed_hint_level, mastery_state


def test_attributed_hint_level_uses_the_window_since_the_last_pass():
    t1 = datetime(2026, 12, 1, tzinfo=UTC)
    t2 = datetime(2026, 12, 2, tzinfo=UTC)
    hints = [(t1, 1), (t2, 3)]
    assert attributed_hint_level(hints, None) == 3
    assert attributed_hint_level(hints, t1) == 3
    assert attributed_hint_level(hints, t2) == 0


def test_mastery_state():
    assert mastery_state(None, False) == "in_progress"
    assert mastery_state(3, True) == "solved_with_hints"
    assert mastery_state(0, True) == "mastered"
