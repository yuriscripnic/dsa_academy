"""Streak calculations over local calendar dates."""

from collections.abc import Iterable
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo


def active_dates(times: Iterable[datetime], tz: ZoneInfo) -> set[date]:
    return {moment.astimezone(tz).date() for moment in times}


def current_streak(dates: set[date], today: date) -> int:
    anchor = today if today in dates else today - timedelta(days=1)
    if anchor not in dates:
        return 0
    streak = 0
    cursor = anchor
    while cursor in dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def longest_streak(dates: set[date]) -> int:
    longest = 0
    for day in dates:
        if day - timedelta(days=1) in dates:
            continue
        length = 0
        cursor = day
        while cursor in dates:
            length += 1
            cursor += timedelta(days=1)
        longest = max(longest, length)
    return longest
