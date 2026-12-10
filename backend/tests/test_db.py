import pytest
from sqlalchemy.exc import IntegrityError

from app.db.models import Mistake, ProblemProgress
from app.db.session import init_db, session_factory


@pytest.mark.asyncio
async def test_models_round_trip(tmp_path):
    db = tmp_path / "test.sqlite"
    await init_db(db)
    async with session_factory(db)() as session:
        session.add(
            ProblemProgress(
                problem_slug="pair-sum-indices",
                max_hint_level=0,
                mastery_state="in_progress",
            )
        )
        await session.commit()
        row = await session.get(ProblemProgress, "pair-sum-indices")
    assert row is not None and row.mastery_state == "in_progress"


@pytest.mark.asyncio
async def test_mistake_attempt_id_is_unique(tmp_path):
    db = tmp_path / "test.sqlite"
    await init_db(db)
    async with session_factory(db)() as session:
        session.add_all(
            [
                Mistake(problem_slug="p", attempt_id=1, type="implementation", source="auto"),
                Mistake(problem_slug="p", attempt_id=1, type="boundary", source="manual"),
            ]
        )
        with pytest.raises(IntegrityError):
            await session.commit()
