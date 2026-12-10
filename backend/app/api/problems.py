"""Hint reveal endpoint."""

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_progress_service
from app.schemas.catalog import HintOut
from app.services.progress import HintOrderError, ProgressService

router = APIRouter(prefix="/api", tags=["problems"])


@router.post("/problems/{slug}/hints/{level}", response_model=HintOut)
async def reveal_hint(
    slug: str,
    level: int,
    service: ProgressService = Depends(get_progress_service),
) -> HintOut:
    try:
        text = await service.reveal_hint(slug, level)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="problem not found") from exc
    except HintOrderError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return HintOut(level=level, text=text)
