from pathlib import Path

import pytest

from app.content.registry import load_content
from app.playground.loader import load_playground
from app.services.grading import case_specs, stage_case_specs
from app.services.playground_traces import TraceRunner
from app.services.runner import SubprocessRunner

ROOT = Path(__file__).resolve().parents[2]


def test_technique_references_resolve():
    bundle = load_content(ROOT / "content")
    playground = load_playground(ROOT / "content" / "playground")
    project_slugs = {
        project.meta.slug for project in playground.projects.values()
    }
    for technique in bundle.techniques.values():
        assert set(technique.patterns) <= set(bundle.patterns), technique.slug
        assert set(technique.projects) <= project_slugs, technique.slug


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
    trace_runner = TraceRunner()
    for project in playground.projects.values():
        for stage in project.stages:
            label = f"{project.meta.slug}/{stage.meta.slug}"
            result = await runner.run(stage.reference_code, stage_case_specs(stage))
            assert result.status == "passed", label
            for approach in stage.meta.comparison:
                for scenario in stage.scenarios:
                    traced = await trace_runner.trace(
                        approach.code,
                        stage.meta.function_name,
                        scenario.args,
                        event_limit=1,
                    )
                    assert traced.status == "ok", (
                        f"{label}/compare/{approach.id}/{scenario.id}"
                    )
