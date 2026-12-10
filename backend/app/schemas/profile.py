from datetime import datetime

from pydantic import BaseModel

from app.schemas.catalog import PatternOut


class ProfileOut(BaseModel):
    total_xp: int
    level: int
    xp_into_level: int
    xp_for_next: int
    current_streak: int
    longest_streak: int
    solved_count: int
    mastered_count: int


class RecentAttemptOut(BaseModel):
    id: int
    problem_slug: str
    problem_title: str
    mode: str
    status: str
    passed: int
    total: int
    created_at: datetime


class DashboardOut(BaseModel):
    profile: ProfileOut
    patterns: list[PatternOut]
    recent_attempts: list[RecentAttemptOut]
    continue_problem: str | None
    weakest_pattern: str | None
