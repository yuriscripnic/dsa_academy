"""Validate every reference solution through the production runner."""

import asyncio
import sys

from app.config import Settings
from app.content.registry import ContentError, load_content
from app.playground.loader import PlaygroundContentError, load_playground
from app.services.grading import case_specs, stage_case_specs
from app.services.playground_traces import TraceRunner
from app.services.runner import SubprocessRunner


def main() -> None:
    settings = Settings()
    try:
        bundle = load_content(settings.content_dir)
    except ContentError as exc:
        print(f"content error: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc
    try:
        playground = load_playground(settings.content_dir / "playground")
    except PlaygroundContentError as exc:
        print(f"playground content error: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc

    async def run_all() -> tuple[list[str], int]:
        runner = SubprocessRunner()
        trace_runner = TraceRunner()
        failures: list[str] = []
        for problem in bundle.problems.values():
            result = await runner.run(problem.reference_code, case_specs(problem))
            if result.status != "passed":
                failures.append(problem.meta.slug)
                print(f"FAIL {problem.meta.slug}: {result.status}", file=sys.stderr)
        playground_stages = 0
        for project in playground.projects.values():
            for stage in project.stages:
                playground_stages += 1
                label = f"{project.meta.slug}/{stage.meta.slug}"
                result = await runner.run(
                    stage.reference_code, stage_case_specs(stage)
                )
                if result.status != "passed":
                    failures.append(label)
                    print(f"FAIL {label}: {result.status}", file=sys.stderr)
                for approach in stage.meta.comparison:
                    for scenario in stage.scenarios:
                        traced = await trace_runner.trace(
                            approach.code,
                            stage.meta.function_name,
                            scenario.args,
                            event_limit=1,
                            timeout_s=settings.runner_timeout_s,
                        )
                        if traced.status != "ok":
                            comparison_label = (
                                f"{label}/compare/{approach.id}/{scenario.id}"
                            )
                            failures.append(comparison_label)
                            print(
                                f"FAIL {comparison_label}: {traced.status}",
                                file=sys.stderr,
                            )
        return failures, playground_stages

    failures, playground_stages = asyncio.run(run_all())
    if failures:
        raise SystemExit(1)
    print(
        f"validated {len(bundle.problems)} reference solutions and "
        f"{playground_stages} playground stages"
    )


if __name__ == "__main__":
    main()
