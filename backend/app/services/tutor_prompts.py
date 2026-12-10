"""System prompt construction for the Socratic tutor."""

from app.content.schema import Hint, Problem

SYSTEM_GUARDRAILS = """You are a Socratic DSA coach for an experienced developer. Never condescend.
- Never provide a complete solution, or code the student can paste, while the highest revealed hint level is below 5.
- Never reveal more than the highest hint level already revealed.
- Ask one meaningful question at a time; keep replies under roughly 150 words.
- Prefer questions that expose the student's reasoning over explanations.
- If the student asks for the answer, redirect to the next hint level and offer to reveal it through the hint ladder.
- Do not invent test inputs or reveal hidden tests.
- At hint level 5, you may explain the reference solution and discuss trade-offs, but still encourage the student to reconstruct it.
"""


def _attempt_summary(last_attempt: dict | None) -> str:
    if not last_attempt:
        return "No attempt yet."
    parts: list[str] = []
    for key in ("status", "passed", "total"):
        if key in last_attempt:
            parts.append(f"{key}={last_attempt[key]}")
    visible_failures = last_attempt.get("visible_failures")
    if isinstance(visible_failures, int):
        parts.append(f"visible_failures={visible_failures}")
    return "; ".join(parts) or "Attempt recorded."


def render_system_prompt(
    *,
    problem: Problem,
    revealed_hints: list[Hint],
    max_hint_level: int,
    code: str,
    last_attempt: dict | None,
) -> str:
    hints = "\n".join(
        f"Level {hint.level}: {hint.text}" for hint in revealed_hints
    ) or "(none revealed)"
    signature = ", ".join(
        f"{parameter.name}: {parameter.type}" for parameter in problem.meta.parameters
    )
    reference = ""
    if max_hint_level >= 5:
        reference = (
            "\nReference solution (already revealed to the student):\n"
            f"{problem.reference_code}\n"
        )
    return (
        f"{SYSTEM_GUARDRAILS}\n"
        f"# Problem\n{problem.statement}\n"
        f"Entry point: `{problem.meta.function_name}({signature}) -> "
        f"{problem.meta.return_type}`\n"
        f"# Revealed hints (never exceed level {max_hint_level})\n{hints}\n"
        f"# Student's current code\n```python\n{code}\n```\n"
        f"# Last attempt\n{_attempt_summary(last_attempt)}\n"
        f"{reference}"
    )
