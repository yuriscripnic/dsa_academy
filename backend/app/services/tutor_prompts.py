"""System prompt construction for the Socratic tutor."""

from app.content.schema import Hint, PatternContent, Problem
from app.playground.schema import PlaygroundStage

PLAYGROUND_GUARDRAILS = """You are a Socratic coach inside the DSA Academy Algorithm Playground, working with an experienced developer on one stage of a hands-on project. Never condescend.
- Never provide a complete or pasteable implementation while the highest revealed hint level is below 5; guide with questions, direction, and pseudocode at most.
- Never reveal more than the highest hint level already revealed. At hint level 5 you may discuss the reference solution and its trade-offs.
- Never invent, reveal, or guess hidden tests. Deterministic tests decide correctness; you are not authoritative about whether code passes.
- Ask one meaningful question at a time; keep replies under roughly 150 words.
- Prefer suggesting experiments (scenarios, input shapes, edge cases) over handing over answers."""

SYSTEM_GUARDRAILS = """You are a Socratic DSA coach for an experienced developer. Never condescend.
- Never provide a complete solution, or code the student can paste, while the highest revealed hint level is below 5.
- Never reveal more than the highest hint level already revealed.
- Ask one meaningful question at a time; keep replies under roughly 150 words.
- Prefer questions that expose the student's reasoning over explanations.
- If the student asks for the answer, redirect to the next hint level and offer to reveal it through the hint ladder.
- Do not invent test inputs or reveal hidden tests.
- At hint level 5, you may explain the reference solution and discuss trade-offs, but still encourage the student to reconstruct it.
"""

DEBRIEF_GUARDRAILS = """# Debrief mode
The student just submitted. Write a post-submission debrief: what went well,
the most important gap, one concrete next step, and one question. Under 200
words. Do not reveal hidden tests or the reference solution.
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


def _pattern_section(pattern: PatternContent) -> str:
    return (
        f"# Pattern: {pattern.title}\n"
        f"Notes: {'; '.join(pattern.notes)}\n"
        f"Recognition signals: {'; '.join(pattern.recognition_signals)}\n"
        f"Use when: {'; '.join(pattern.use_when)}\n"
        f"Avoid when: {'; '.join(pattern.avoid_when)}\n"
        f"Typical complexity: {pattern.typical_complexity}\n"
        f"Common mistakes: {'; '.join(pattern.common_mistakes)}\n"
    )


def _attempts_section(attempts: list[dict] | None) -> str:
    if not attempts:
        return "No recent attempts."
    return "\n".join(
        f"- {item['mode']} {item['status']} {item['passed']}/{item['total']}"
        for item in attempts
    )


def render_system_prompt(
    *,
    problem: Problem,
    pattern: PatternContent,
    revealed_hints: list[Hint],
    max_hint_level: int,
    code: str,
    last_attempt: dict | None,
    recent_attempts: list[dict] | None = None,
    debrief: bool = False,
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
    debrief_section = DEBRIEF_GUARDRAILS if debrief else ""
    return (
        f"{SYSTEM_GUARDRAILS}\n"
        f"{_pattern_section(pattern)}"
        f"# Problem\n{problem.statement}\n"
        f"Entry point: `{problem.meta.function_name}({signature}) -> "
        f"{problem.meta.return_type}`\n"
        f"# Revealed hints (never exceed level {max_hint_level})\n{hints}\n"
        f"# Student's current code\n```python\n{code}\n```\n"
        f"# Recent attempts\n{_attempts_section(recent_attempts)}\n"
        f"# Last attempt\n{_attempt_summary(last_attempt)}\n"
        f"{reference}"
        f"{debrief_section}"
    )


def _playground_attempts_section(attempts: list[dict] | None) -> str:
    if not attempts:
        return "No attempts yet."
    return "\n".join(
        f"- {item['kind']} {item['status']} {item['passed']}/{item['total']}"
        for item in attempts
    )


def render_playground_system_prompt(
    *,
    project_title: str,
    domain: str,
    stage: PlaygroundStage,
    max_hint_level: int,
    code: str,
    attempts: list[dict] | None,
    scenario_summary: str | None,
) -> str:
    hints = "\n".join(
        f"Level {hint.level}: {hint.text}"
        for hint in stage.hints
        if hint.level <= max_hint_level
    ) or "(none revealed)"
    signature = ", ".join(
        f"{parameter.name}: {parameter.type}"
        for parameter in stage.meta.parameters
    )
    constraints = (
        "\n".join(f"- {constraint}" for constraint in stage.meta.constraints)
        or "(none)"
    )
    reference = ""
    if max_hint_level >= 5:
        reference = (
            "\n# Reference solution (already revealed to the student)\n"
            f"```python\n{stage.reference_code}\n```\n"
        )
    return (
        f"{PLAYGROUND_GUARDRAILS}\n"
        f"# Project\n"
        f"Title: {project_title}\n"
        f"Domain: {domain}\n"
        f"# Stage\n"
        f"Title: {stage.meta.title}\n"
        f"Objective: {stage.meta.objective}\n"
        f"Statement:\n{stage.statement[:4000]}\n"
        f"Constraints:\n{constraints}\n"
        f"# Entry point\n"
        f"`{stage.meta.function_name}({signature}) -> "
        f"{stage.meta.return_type}`\n"
        f"Time complexity: {stage.meta.time_complexity}\n"
        f"Space complexity: {stage.meta.space_complexity}\n"
        f"# Revealed hints (never exceed level {max_hint_level})\n"
        f"{hints}\n"
        f"# Student's current code\n"
        f"```python\n{code[:4000]}\n```\n"
        f"# Recent attempts\n{_playground_attempts_section(attempts)}\n"
        f"# Current experiment\n"
        f"{scenario_summary or 'No scenario selected yet.'}\n"
        f"{reference}"
    )
