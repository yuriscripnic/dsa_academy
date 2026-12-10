from pathlib import Path

import pytest

from app.content.registry import load_content
from app.services.grading import case_specs
from app.services.runner import SubprocessRunner


@pytest.mark.asyncio
async def test_seed_references_pass():
    bundle = load_content(Path(__file__).resolve().parents[2] / "content")
    runner = SubprocessRunner()
    for problem in bundle.problems.values():
        result = await runner.run(problem.reference_code, case_specs(problem))
        assert result.status == "passed", problem.meta.slug
