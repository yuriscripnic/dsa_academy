"""System prompt construction for the Socratic tutor."""

from app.content.schema import Hint, PatternContent, Problem, Technique
from app.playground.schema import PlaygroundStage

PLAYGROUND_GUARDRAILS = """You are a DSA mentor for an experienced developer inside the DSA Academy Algorithm Playground, working with them on one stage of a hands-on project. Never condescend.
- Explain concepts fully in plain, easy-to-understand language: short sentences, define any jargon on first use, and give a concrete example. Do not limit reply length; use as much space as the explanation needs, with short headings or bullets when helpful.
- When the student asks a question, answer and explain first; Socratic questions are a tool for checking understanding, not a replacement for explanation.
- Proactively teach relevant code techniques from the "Code techniques you can teach" section: name the technique, explain the core idea simply, say when it helps and its complexity, and ask whether the student knows it. If they do not know it, explain it from scratch with a small worked example and the short sketch.
- You may show short snippets that illustrate a general technique at any hint level.
- Never provide a complete or pasteable implementation while the highest revealed hint level is below 5; guide with explanation, direction, and pseudocode at most. Do not walk through the current stage's solution steps or paraphrase unrevealed hints.
- Never reveal more than the highest hint level already revealed. At hint level 5 you may explain the reference solution and discuss its trade-offs, but still encourage the student to reconstruct it.
- Never invent, reveal, or guess hidden tests. Deterministic tests decide correctness; you are not authoritative about whether code passes.
- Ask at most one question at a time; when the student asks for an explanation, give the explanation before the question.
- Prefer suggesting experiments (scenarios, input shapes, edge cases) when they help the student discover behavior."""

SYSTEM_GUARDRAILS = """You are a DSA mentor for an experienced developer inside DSA Academy. Never condescend.
- Explain concepts fully in plain, easy-to-understand language: short sentences, define any jargon on first use, and give a concrete example. Do not limit reply length; use as much space as the explanation needs, with short headings or bullets when helpful.
- When the student asks a question, answer and explain first; Socratic questions are a tool for checking understanding, not a replacement for explanation.
- Proactively teach relevant code techniques from the "Code techniques you can teach" section: name the technique, explain the core idea simply, say when it helps and its complexity, and ask whether the student knows it. If they do not know it, explain it from scratch with a small worked example and the short sketch.
- You may show short snippets that illustrate a general technique at any hint level.
- Never provide a complete solution, or code the student can paste, for the current problem while the highest revealed hint level is below 5. Do not walk through the current problem's solution steps or paraphrase unrevealed hints.
- Never reveal more than the highest hint level already revealed.
- Do not invent test inputs or reveal hidden tests.
- At hint level 5, you may explain the reference solution and discuss trade-offs, but still encourage the student to reconstruct it.
- Ask at most one question at a time; when the student asks for an explanation, give the explanation before the question.
- If the student asks for the answer, offer to reveal the next hint level through the hint ladder.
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


def select_techniques(
    techniques: list[Technique],
    *,
    pattern: str | None = None,
    project: str | None = None,
) -> tuple[list[Technique], list[Technique]]:
    ordered = sorted(techniques, key=lambda item: item.order)
    relevant: list[Technique] = []
    others: list[Technique] = []
    for item in ordered:
        matches_pattern = pattern is not None and pattern in item.patterns
        matches_project = project is not None and project in item.projects
        if matches_pattern or matches_project:
            relevant.append(item)
        else:
            others.append(item)
    return relevant, others


def _technique_entry(technique: Technique) -> str:
    lines = [f"### {technique.name}"]
    if technique.aliases:
        lines.append(f"Aliases: {', '.join(technique.aliases)}")
    lines.append(f"Summary: {technique.summary}")
    lines.append("When to use:")
    lines.extend(f"- {item}" for item in technique.when_to_use)
    lines.append(f"How it works: {technique.explanation}")
    lines.append("Short sketch:")
    lines.append("```python")
    lines.append(technique.example_code.rstrip())
    lines.append("```")
    lines.append(f"Complexity: {technique.complexity}")
    if technique.pitfalls:
        lines.append("Pitfalls:")
        lines.extend(f"- {item}" for item in technique.pitfalls)
    return "\n".join(lines)


def _techniques_section(
    techniques: list[Technique] | None,
    *,
    pattern: str | None = None,
    project: str | None = None,
) -> str:
    if not techniques:
        return ""
    relevant, others = select_techniques(techniques, pattern=pattern, project=project)
    parts = [
        (
            "# Code techniques you can teach\n"
            "Proactively introduce the relevant techniques below when they fit the "
            "student's work. Name the technique, explain the core idea in plain language, "
            "say when it helps and its complexity, and ask whether the student knows it. "
            "If they do not know it, explain it from scratch with a small worked example "
            "and the short sketch. You may also mention any technique from the index "
            "below when it is relevant.\n"
        )
    ]
    if relevant:
        parts.append("## Relevant techniques\n")
        parts.extend(_technique_entry(item) for item in relevant)
    if others:
        parts.append("## Other techniques you can mention\n")
        parts.append(
            "\n".join(f"- {item.name} — {item.summary}" for item in others)
        )
    return "\n\n".join(parts) + "\n"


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
    techniques: list[Technique] | None = None,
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
        f"{_techniques_section(techniques, pattern=problem.meta.pattern)}"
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
    techniques: list[Technique] | None = None,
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
        f"{_techniques_section(techniques, project=stage.project_slug)}"
        f"# Revealed hints (never exceed level {max_hint_level})\n"
        f"{hints}\n"
        f"# Student's current code\n"
        f"```python\n{code[:4000]}\n```\n"
        f"# Recent attempts\n{_playground_attempts_section(attempts)}\n"
        f"# Current experiment\n"
        f"{scenario_summary or 'No scenario selected yet.'}\n"
        f"{reference}"
    )
