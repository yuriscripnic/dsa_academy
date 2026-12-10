"""Map authored content into runner cases."""

from app.content.schema import Problem
from app.services.runner import ArgCheckSpec, CaseSpec


def case_specs(problem: Problem, visible_only: bool = False) -> list[CaseSpec]:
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
            function_name=problem.meta.function_name,
        )
        for case in problem.tests
        if case.visible or not visible_only
    ]
