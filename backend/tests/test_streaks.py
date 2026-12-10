from datetime import date

from app.core.streaks import current_streak, longest_streak


def test_streaks():
    dates = {date(2026, 12, 1), date(2026, 12, 2), date(2026, 12, 4)}
    assert current_streak(dates, date(2026, 12, 4)) == 1
    assert current_streak({date(2026, 12, 3)}, date(2026, 12, 4)) == 1
    assert current_streak({date(2026, 12, 1)}, date(2026, 12, 4)) == 0
    assert longest_streak(dates) == 2
