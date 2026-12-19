from pathlib import Path

import pytest

from app.content.registry import load_content
from app.playground.loader import load_playground
from app.services.grading import case_specs, stage_case_specs
from app.services.runner import SubprocessRunner

ROOT = Path(__file__).resolve().parents[2]


@pytest.mark.asyncio
async def test_seed_references_pass():
    bundle = load_content(ROOT / "content")
    runner = SubprocessRunner()
    for problem in bundle.problems.values():
        result = await runner.run(problem.reference_code, case_specs(problem))
        assert result.status == "passed", problem.meta.slug


@pytest.mark.asyncio
async def test_seed_playground_references_pass():
    playground = load_playground(ROOT / "content" / "playground")
    runner = SubprocessRunner()
    for project in playground.projects.values():
        for stage in project.stages:
            result = await runner.run(stage.reference_code, stage_case_specs(stage))
            assert result.status == "passed", (
                f"{project.meta.slug}/{stage.meta.slug}"
            )
