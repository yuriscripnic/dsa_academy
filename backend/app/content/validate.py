"""Validate every reference solution through the production runner."""

import asyncio
import sys

from app.config import Settings
from app.content.registry import ContentError, load_content
from app.services.grading import case_specs
from app.services.runner import SubprocessRunner


def main() -> None:
    try:
        bundle = load_content(Settings().content_dir)
    except ContentError as exc:
        print(f"content error: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc

    async def run_all() -> list[str]:
        runner = SubprocessRunner()
        failures: list[str] = []
        for problem in bundle.problems.values():
            result = await runner.run(problem.reference_code, case_specs(problem))
            if result.status != "passed":
                failures.append(problem.meta.slug)
                print(f"FAIL {problem.meta.slug}: {result.status}", file=sys.stderr)
        return failures

    failures = asyncio.run(run_all())
    if failures:
        raise SystemExit(1)
    print(f"validated {len(bundle.problems)} reference solutions")


if __name__ == "__main__":
    main()
