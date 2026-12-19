"""Map authored content into runner cases."""

from collections.abc import Sequence

from app.content.schema import Problem, TestCase
from app.playground.schema import PlaygroundStage
from app.schemas.run import CaseOut
from app.services.runner import ArgCheckSpec, CaseResult, CaseSpec


def case_specs_for(
    function_name: str,
    tests: Sequence[TestCase],
    visible_only: bool = False,
) -> list[CaseSpec]:
    return [
        CaseSpec(
            name=case.name,
            args=case.args,
            expected=case.expected,
            visible=case.visible,
            check_args_after=tuple(
                ArgCheckSpec(
                    arg_index=check.arg_index,
                    compare=check.compare,
                    expected=check.expected,
                )
                for check in case.check_args_after
            ),
            function_name=function_name,
        )
        for case in tests
        if case.visible or not visible_only
    ]


def stage_case_specs(
    stage: PlaygroundStage, visible_only: bool = False
) -> list[CaseSpec]:
    return case_specs_for(stage.meta.function_name, stage.tests, visible_only)


def case_specs(problem: Problem, visible_only: bool = False) -> list[CaseSpec]:
    return case_specs_for(problem.meta.function_name, problem.tests, visible_only)


def redact_for_client(results: Sequence[CaseResult]) -> list[CaseOut]:
    return [
        CaseOut(
            name=result.name,
            visible=result.visible,
            passed=result.passed,
            duration_ms=result.duration_ms,
            error_type=result.error_type,
            error_message=result.error_message if result.visible else None,
            expected=result.expected if result.visible else None,
            actual=result.actual if result.visible else None,
        )
        for result in results
    ]

