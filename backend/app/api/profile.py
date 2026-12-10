"""Profile and dashboard endpoints."""

from dataclasses import asdict

from fastapi import APIRouter, Depends

from app.api.catalog import pattern_out
from app.api.deps import get_progress_service
from app.schemas.profile import DashboardOut, ProfileOut, RecentAttemptOut
from app.services.progress import ProgressService

router = APIRouter(prefix="/api", tags=["profile"])


@router.get("/profile", response_model=ProfileOut)
async def get_profile(
    service: ProgressService = Depends(get_progress_service),
) -> ProfileOut:
    return ProfileOut(**asdict(await service.profile()))


@router.get("/dashboard", response_model=DashboardOut)
async def get_dashboard(
    service: ProgressService = Depends(get_progress_service),
) -> DashboardOut:
    view = await service.dashboard()
    summaries = {summary.slug: summary for summary in view.patterns}
    return DashboardOut(
        profile=ProfileOut(**asdict(view.profile)),
        patterns=[
            pattern_out(pattern, summaries[pattern.slug])
            for pattern in service.content.patterns()
        ],
        recent_attempts=[
            RecentAttemptOut(**asdict(attempt)) for attempt in view.recent_attempts
        ],
        continue_problem=view.continue_problem,
        weakest_pattern=view.weakest_pattern,
    )
