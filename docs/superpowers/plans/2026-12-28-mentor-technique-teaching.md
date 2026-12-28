# Mentor Technique Teaching Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Teach both mentors (problem mentor and Playground stage coach) to explain concepts plainly, without a word cap, and proactively teach a curated catalog of code techniques beyond the six pattern families.

**Architecture:** Add a validated `content/techniques/*.yaml` catalog loaded into `ContentBundle`. Rewrite the two system-prompt guardrails to be explanatory and plain-language, and inject relevant technique entries plus an index of the rest into both system prompts via shared helpers in `tutor_prompts.py`.

**Tech Stack:** Python 3.12, Pydantic v2, PyYAML, pytest; React/TypeScript frontend text-only change.

**Spec:** `docs/superpowers/specs/2026-12-28-mentor-technique-teaching-design.md`

## Global Constraints

- Do not commit or push. Leave all changes in the working tree for the user to review.
- Do not touch unrelated working-tree files (`frontend/vite.config.ts`, `feature-mobile-interface.md`, `CLAUDE-algorithm-playground.md`, `algorithm-playground.md.old`, `start.sh`).
- Use the project virtualenv directly: `backend/.venv/bin/pytest`, `.venv/bin/ruff`, `.venv/bin/mypy`. Do not use `uv run`.
- Hidden test details and hidden scenario data must never enter either mentor's system prompt.
- The reference solution enters a mentor prompt only when `max_hint_level >= 5`.
- Preserve the context budget: `system = system[: max_tokens * 4]` with default `max_tokens = 6000` (24,000 chars).
- Keep integrations with the Interview flow unchanged.

## Review Focus

1. Student asks about a technique that does not match the current problem pattern or Playground project — the mentor must still see it in the compact index and be able to explain it. Covered by the "Other techniques you can mention" tests in Task 4.
2. Techniques at hint level 0 must not leak the current problem's solution or reference code. Covered by reference-hidden assertions in Task 4 and existing hint-gating tests in Tasks 5–6.
3. Malformed authored technique content (unknown pattern/project, missing required field, invalid Python in `example_code`, no pattern/project mapping) must fail content loading/startup with `ContentError`. Covered in Tasks 1–3.
4. Adding the catalog must not truncate the problem/stage details, guardrails, or level-5 reference out of the 24,000-char prompt. Covered by the context-budget tests in Task 4.
5. A technique entry must render fully (explanation, sketch, complexity) for relevant items but only as a one-line index entry for unrelated items. Covered by Task 4 tests.

---

### Task 1: Technique schema, loader, and registry accessor

**Files:**
- Modify: `backend/app/content/schema.py`
- Modify: `backend/app/content/registry.py`
- Create: `content/techniques/prefix-sums.yaml`
- Modify: `backend/tests/test_content.py`

**Interfaces:**
- Consumes: `ContentBundle`, `PatternContent`, `ContentError`, `load_content`.
- Produces:
  - `Technique` Pydantic model with fields `slug`, `name`, `aliases: list[str]`, `summary`, `when_to_use: list[str]`, `explanation`, `example_code`, `complexity`, `pitfalls: list[str]`, `patterns: list[str]`, `projects: list[str]`, `order: int`.
  - `ContentBundle.techniques: dict[str, Technique]`.
  - `ContentRegistry.techniques() -> list[Technique]` sorted by `order`.
  - `load_content(content_dir)` requires `content_dir/techniques/*.yaml`, validates entries, and raises `ContentError` with the path/slug on failure.

- [ ] **Step 1: Write the failing tests** in `backend/tests/test_content.py`

```python
def test_loads_seed_technique_catalog():
    bundle = load_content(ROOT / "content")
    assert "prefix-sums" in bundle.techniques
    technique = bundle.techniques["prefix-sums"]
    assert technique.name == "Prefix sums"
    assert "arrays-hash-maps" in technique.patterns


def test_rejects_unknown_technique_pattern(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    path = content / "techniques/prefix-sums.yaml"
    data = yaml.safe_load(path.read_text())
    data["patterns"] = ["no-such-pattern"]
    path.write_text(yaml.safe_dump(data))
    with pytest.raises(ContentError, match="unknown pattern"):
        load_content(content)


def test_rejects_invalid_technique_example_code(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    path = content / "techniques/prefix-sums.yaml"
    data = yaml.safe_load(path.read_text())
    data["example_code"] = "def broken(:"
    path.write_text(yaml.safe_dump(data))
    with pytest.raises(ContentError, match="example_code"):
        load_content(content)


def test_rejects_technique_without_pattern_or_project(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    path = content / "techniques/prefix-sums.yaml"
    data = yaml.safe_load(path.read_text())
    data["patterns"] = []
    data["projects"] = []
    path.write_text(yaml.safe_dump(data))
    with pytest.raises(ContentError, match="at least one pattern or project"):
        load_content(content)
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_content.py -k technique -q`
Expected: FAIL (no `techniques` directory / `ContentBundle` has no `techniques` field).

- [ ] **Step 3: Add the `Technique` model and `ContentBundle.techniques`** in `backend/app/content/schema.py`

```python
class Technique(BaseModel):
    slug: str = Field(min_length=1)
    name: str = Field(min_length=1)
    aliases: list[str] = Field(default_factory=list)
    summary: str = Field(min_length=1)
    when_to_use: list[str] = Field(min_length=1)
    explanation: str = Field(min_length=1)
    example_code: str = Field(min_length=1)
    complexity: str = Field(min_length=1)
    pitfalls: list[str] = Field(default_factory=list)
    patterns: list[str] = Field(default_factory=list)
    projects: list[str] = Field(default_factory=list)
    order: int
```

Add `techniques: dict[str, Technique] = Field(default_factory=dict)` to `ContentBundle`.

- [ ] **Step 4: Load and validate techniques in `backend/app/content/registry.py`**

Add a `_load_techniques(content_dir: Path, pattern_slugs: set[str]) -> dict[str, Technique]` helper that:
- raises `ContentError(f"{techniques_dir}: techniques directory is missing")` when `content_dir / "techniques"` is not a directory;
- validates each `*.yaml` with `Technique.model_validate`;
- rejects `technique.slug != path.stem`;
- rejects duplicate slugs;
- rejects patterns not in `pattern_slugs` with message containing `unknown pattern`;
- rejects entries with neither `patterns` nor `projects` with message containing `at least one pattern or project`;
- compiles `example_code` with `compile(technique.example_code, f"<technique {technique.slug}>", "exec")` and raises `ContentError` containing `example_code` on `SyntaxError`.

Call it from `load_content` and pass `techniques=techniques` into `ContentBundle`. Add `ContentRegistry.techniques()` returning `sorted(self._bundle.techniques.values(), key=lambda item: item.order)`.

- [ ] **Step 5: Create the first catalog entry** `content/techniques/prefix-sums.yaml`

Use these fields and mappings; write plain-language original text:

```yaml
slug: prefix-sums
name: Prefix sums
aliases: [running sum, cumulative sum]
summary: Precompute cumulative sums so any contiguous range sum takes O(1).
when_to_use:
  - You need many range-sum queries on an array.
  - A subarray sum must equal a target, so equal prefix sums reveal a match.
  - A sliding window is tracked with a running sum.
explanation: >-
  Build an array prefix where prefix[i + 1] is the sum of the first i + 1
  elements. Then the sum of nums[left:right] is prefix[right] - prefix[left],
  one subtraction instead of an inner loop. For nums = [2, 4, 1, 7],
  prefix = [0, 2, 6, 7, 14], and the sum of nums[1:3] is 7 - 2 = 5.
example_code: |
  prefix = [0]
  for value in nums:
      prefix.append(prefix[-1] + value)
  range_sum = prefix[right] - prefix[left]
complexity: O(n) preprocessing time and O(n) space; each range sum is O(1).
pitfalls:
  - Off-by-one indexing; prefix has length n + 1 and prefix[i] sums the first i items.
  - Storing only the running sum when you need to look up earlier prefix values.
patterns: [arrays-hash-maps, sliding-window, two-pointers, binary-search]
projects: []
order: 1
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `cd backend && .venv/bin/pytest tests/test_content.py -q`
Expected: PASS.

---

### Task 2: Complete seed technique catalog

**Files:**
- Create: `content/techniques/difference-array.yaml`
- Create: `content/techniques/frequency-counting.yaml`
- Create: `content/techniques/boyer-moore-majority.yaml`
- Create: `content/techniques/in-place-write-pointer.yaml`
- Create: `content/techniques/fast-slow-pointers.yaml`
- Create: `content/techniques/binary-search-on-answer.yaml`
- Create: `content/techniques/monotonic-deque.yaml`
- Create: `content/techniques/heap-top-k.yaml`
- Create: `content/techniques/counting-bucket-sort.yaml`
- Create: `content/techniques/iterative-dfs-stack.yaml`
- Create: `content/techniques/bfs-level-order.yaml`
- Create: `content/techniques/union-find.yaml`
- Create: `content/techniques/topological-sort-kahn.yaml`
- Create: `content/techniques/memoized-recursion.yaml`
- Create: `content/techniques/backtracking-template.yaml`
- Create: `content/techniques/interval-scheduling.yaml`
- Create: `content/techniques/dijkstra-lazy-heap.yaml`
- Modify: `backend/tests/test_content.py`

**Interfaces:**
- Consumes: `Technique` schema and loader from Task 1.
- Produces: 18-technique catalog used by prompt rendering in Task 4.

- [ ] **Step 1: Write the failing inventory test** in `backend/tests/test_content.py`

```python
EXPECTED_TECHNIQUES = {
    "prefix-sums", "difference-array", "frequency-counting",
    "boyer-moore-majority", "in-place-write-pointer", "fast-slow-pointers",
    "binary-search-on-answer", "monotonic-deque", "heap-top-k",
    "counting-bucket-sort", "iterative-dfs-stack", "bfs-level-order",
    "union-find", "topological-sort-kahn", "memoized-recursion",
    "backtracking-template", "interval-scheduling", "dijkstra-lazy-heap",
}


def test_seed_technique_inventory_is_complete():
    bundle = load_content(ROOT / "content")
    assert set(bundle.techniques) == EXPECTED_TECHNIQUES
    for slug, technique in bundle.techniques.items():
        assert technique.slug == slug
        assert technique.summary.strip()
        assert technique.explanation.strip()
        assert technique.when_to_use
        assert technique.example_code.strip()
        assert technique.complexity.strip()
    assert "O(1)" in bundle.techniques["boyer-moore-majority"].complexity


def test_registry_lists_techniques_in_order():
    registry = ContentRegistry(load_content(ROOT / "content"))
    techniques = registry.techniques()
    assert len(techniques) == 18
    assert [item.order for item in techniques] == sorted(
        item.order for item in techniques
    )
```

Add `ContentRegistry` to the existing `from app.content.registry import ...` line.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_content.py -k technique -q`
Expected: FAIL (inventory missing).

- [ ] **Step 3: Author the remaining 17 technique files**

Each file uses the Task 1 YAML fields with original, accurate, plain-language text: `explanation` 2–4 sentences with a concrete example; `example_code` a focused sketch of at most ~8 lines that compiles; `when_to_use` 2–4 recognition signals; `complexity`; `pitfalls` 1–3 items. Use these exact `slug`, `name`, `order`, `patterns`, and `projects` mappings (names must match exactly because prompt tests assert them):

| order | slug | name | patterns | projects |
|---|---|---|---|---|
| 2 | difference-array | Difference array | arrays-hash-maps, sliding-window | — |
| 3 | frequency-counting | Frequency counting with a hash map | arrays-hash-maps, sliding-window, two-pointers | search-engine |
| 4 | boyer-moore-majority | Boyer-Moore majority vote | arrays-hash-maps | — |
| 5 | in-place-write-pointer | In-place write pointer | two-pointers, arrays-hash-maps | — |
| 6 | fast-slow-pointers | Fast and slow pointers | two-pointers, arrays-hash-maps | — |
| 7 | binary-search-on-answer | Binary search on the answer | binary-search | — |
| 8 | monotonic-deque | Monotonic deque | sliding-window, stack-monotonic | telemetry-lab |
| 9 | heap-top-k | Heap for top-k selection | arrays-hash-maps | search-engine |
| 10 | counting-bucket-sort | Counting and bucket sort | arrays-hash-maps | — |
| 11 | iterative-dfs-stack | Iterative depth-first search | stack-monotonic | route-planner, puzzle-solver |
| 12 | bfs-level-order | Breadth-first search by levels | — | route-planner, puzzle-solver |
| 13 | union-find | Union-find | — | route-planner, task-scheduler |
| 14 | topological-sort-kahn | Topological sort with Kahn's algorithm | — | task-scheduler |
| 15 | memoized-recursion | Memoized recursion | dynamic-programming | budget-planner |
| 16 | backtracking-template | Backtracking template | — | puzzle-solver |
| 17 | interval-scheduling | Greedy interval scheduling | arrays-hash-maps, two-pointers | — |
| 18 | dijkstra-lazy-heap | Dijkstra with a lazy heap | — | route-planner |

Content requirements:
- `boyer-moore-majority`: explain the O(n) time, O(1) space majority-vote cancellation idea with a concrete example.
- `prefix-sums` already exists from Task 1; do not change its mappings.
- Keep each full entry compact (roughly 800–1,200 characters total) so the prompt stays within budget.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && .venv/bin/pytest tests/test_content.py -q`
Expected: PASS.

---

### Task 3: Validate technique project references at startup

**Files:**
- Modify: `backend/app/content/registry.py`
- Modify: `backend/app/main.py`
- Modify: `backend/tests/test_content_references.py`
- Modify: `backend/tests/test_startup.py`

**Interfaces:**
- Consumes: `ContentBundle.techniques`, `PlaygroundRegistry.projects()`, `ContentError`.
- Produces: `validate_technique_projects(bundle: ContentBundle, project_slugs: set[str]) -> None` raising `ContentError` on unknown project slugs; called during app lifespan.

- [ ] **Step 1: Write the failing tests**

In `backend/tests/test_content_references.py`:

```python
def test_technique_references_resolve():
    bundle = load_content(ROOT / "content")
    playground = load_playground(ROOT / "content" / "playground")
    project_slugs = {
        project.meta.slug for project in playground.projects.values()
    }
    for technique in bundle.techniques.values():
        assert set(technique.patterns) <= set(bundle.patterns), technique.slug
        assert set(technique.projects) <= project_slugs, technique.slug
```

In `backend/tests/test_startup.py` (add `import yaml`):

```python
def test_startup_fails_on_unknown_technique_project(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    path = content / "techniques/dijkstra-lazy-heap.yaml"
    data = yaml.safe_load(path.read_text())
    data["projects"] = ["no-such-project"]
    path.write_text(yaml.safe_dump(data))
    app = create_app(
        Settings(
            db_path=tmp_path / "db.sqlite",
            content_dir=content,
            frontend_dist=None,
            tutor_provider="none",
            timezone="UTC",
        )
    )
    with pytest.raises(ContentError, match="unknown project"), TestClient(app):
        pass
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_content_references.py::test_technique_references_resolve tests/test_startup.py::test_startup_fails_on_unknown_technique_project -q`
Expected: startup test FAILS (no validation yet); reference test passes if mappings are right.

- [ ] **Step 3: Add validation helper and call it in `lifespan`**

In `backend/app/content/registry.py`:

```python
def validate_technique_projects(
    bundle: ContentBundle, project_slugs: set[str]
) -> None:
    for technique in bundle.techniques.values():
        for project in technique.projects:
            if project not in project_slugs:
                raise ContentError(
                    f"technique {technique.slug}: unknown project '{project}'"
                )
```

In `backend/app/main.py`, import `validate_technique_projects`, then inside `lifespan`:

```python
content_registry = ContentRegistry(load_content(settings.content_dir))
playground_registry = PlaygroundRegistry(
    load_playground(settings.content_dir / "playground")
)
validate_technique_projects(
    content_registry.bundle,
    {project.meta.slug for project in playground_registry.projects()},
)
app.state.content = content_registry
app.state.playground = playground_registry
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && .venv/bin/pytest tests/test_content_references.py tests/test_startup.py -q`
Expected: PASS.

---

### Task 4: Technique selection, rendering, and rewritten guardrails

**Files:**
- Modify: `backend/app/services/tutor_prompts.py`
- Modify: `backend/tests/test_tutor.py`
- Modify: `backend/tests/test_playground_tutor.py`

**Interfaces:**
- Consumes: `Technique` from `app.content.schema`; `bundle.techniques`.
- Produces:
  - `select_techniques(techniques: list[Technique], *, pattern: str | None = None, project: str | None = None) -> tuple[list[Technique], list[Technique]]` returning `(relevant, others)` sorted by `order`.
  - `render_system_prompt(..., techniques: list[Technique] | None = None)`.
  - `render_playground_system_prompt(..., techniques: list[Technique] | None = None)`.
  - Rewritten `SYSTEM_GUARDRAILS` and `PLAYGROUND_GUARDRAILS`.

- [ ] **Step 1: Update existing assertions and add failing tutor prompt tests**

In `backend/tests/test_tutor.py`, replace the old `"one meaningful question"` assertion with the new guardrail assertions and add `from app.services.tutor_prompts import render_system_prompt` plus:

```python
def test_prompt_uses_explanatory_plain_language_guardrails():
    bundle = load_content(ROOT / "content")
    problem = bundle.problem("pair-sum-indices")
    pattern = bundle.patterns[problem.meta.pattern]
    context = build_context(problem, pattern, [], 0, "code", None, [], 6000)
    assert "Never provide a complete solution" in context.system
    assert "Explain concepts fully in plain, easy-to-understand language" in context.system
    assert "Do not limit reply length" in context.system
    assert "Ask at most one question at a time" in context.system
    assert "general technique at any hint level" in context.system


def test_prompt_includes_relevant_techniques_and_other_index():
    bundle = load_content(ROOT / "content")
    problem = bundle.problem("majority-element")
    pattern = bundle.patterns[problem.meta.pattern]
    system = render_system_prompt(
        problem=problem,
        pattern=pattern,
        revealed_hints=[],
        max_hint_level=0,
        code="STUDENT-CODE",
        last_attempt=None,
        techniques=list(bundle.techniques.values()),
    )
    assert "# Code techniques you can teach" in system
    assert "### Boyer-Moore majority vote" in system
    assert bundle.techniques["boyer-moore-majority"].example_code.strip() in system
    assert "## Other techniques you can mention" in system
    assert "- Dijkstra with a lazy heap —" in system
    assert bundle.techniques["dijkstra-lazy-heap"].example_code.strip() not in system
    assert system.index("# Code techniques you can teach") < system.index(
        "# Student's current code"
    )
    assert problem.reference_code not in system


def test_techniques_fit_context_budget_for_every_problem():
    bundle = load_content(ROOT / "content")
    techniques = list(bundle.techniques.values())
    for problem in bundle.problems.values():
        system = render_system_prompt(
            problem=problem,
            pattern=bundle.patterns[problem.meta.pattern],
            revealed_hints=list(problem.hints),
            max_hint_level=5,
            code="x" * 4000,
            last_attempt={"status": "failed", "passed": 0, "total": 7},
            recent_attempts=[
                {"mode": "submit", "status": "failed", "passed": 0, "total": 7}
            ]
            * 5,
            techniques=techniques,
        )[: 6000 * 4]
        assert "# Code techniques you can teach" in system, problem.meta.slug
        assert problem.reference_code in system, problem.meta.slug
```

- [ ] **Step 2: Add failing Playground prompt tests**

In `backend/tests/test_playground_tutor.py`, update `test_prompt_carries_playground_guardrails` to assert `"Ask at most one question at a time"`, `"Do not limit reply length"`, and keep `"not authoritative"`. Add imports `load_content`, `render_playground_system_prompt` and:

```python
def test_playground_prompt_includes_project_techniques_and_other_index():
    bundle = load_content(ROOT / "content")
    registry = PlaygroundRegistry(load_playground(ROOT / "content" / "playground"))
    project = registry.project("route-planner")
    stage = registry.stage("route-planner", "bfs")
    system = render_playground_system_prompt(
        project_title=project.meta.title,
        domain=project.meta.domain,
        stage=stage,
        max_hint_level=0,
        code="STUDENT-CODE",
        attempts=None,
        scenario_summary=None,
        techniques=list(bundle.techniques.values()),
    )
    assert "# Code techniques you can teach" in system
    assert "### Dijkstra with a lazy heap" in system
    assert "## Other techniques you can mention" in system
    assert "- Boyer-Moore majority vote —" in system
    assert system.index("# Code techniques you can teach") < system.index(
        "# Student's current code"
    )
    assert stage.reference_code not in system


def test_playground_techniques_fit_context_budget():
    bundle = load_content(ROOT / "content")
    registry = PlaygroundRegistry(load_playground(ROOT / "content" / "playground"))
    techniques = list(bundle.techniques.values())
    for project in registry.projects():
        for stage in project.stages:
            system = render_playground_system_prompt(
                project_title=project.meta.title,
                domain=project.meta.domain,
                stage=stage,
                max_hint_level=5,
                code="x" * 4000,
                attempts=None,
                scenario_summary=None,
                techniques=techniques,
            )[: 6000 * 4]
            label = f"{project.meta.slug}/{stage.meta.slug}"
            assert "# Code techniques you can teach" in system, label
            assert stage.reference_code in system, label
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_tutor.py tests/test_playground_tutor.py -q`
Expected: FAIL (missing `techniques` parameter/section, old guardrail wording).

---

- [ ] **Step 4: Implement selection, rendering, and rewrite guardrails** in `backend/app/services/tutor_prompts.py`

Do not weaken the existing hidden-test/reference rules. Replace `SYSTEM_GUARDRAILS` with:

```text
You are a DSA mentor for an experienced developer inside DSA Academy. Never condescend.
- Explain concepts fully in plain, easy-to-understand language: short sentences, define any jargon on first use, and give a concrete example. Do not limit reply length; use as much space as the explanation needs, with short headings or bullets when helpful.
- When the student asks a question, answer and explain first; Socratic questions are a tool for checking understanding, not a replacement for explanation.
- Proactively teach relevant code techniques from the "Code techniques you can teach" section: name the technique, explain the core idea simply, say when it helps and its complexity, and ask whether the student knows it. If they do not know it, explain it from scratch with a small worked example and the short sketch.
- You may show short snippets that illustrate a general technique at any hint level.
- Never provide a complete solution, or code the student can paste, for the current problem while the highest revealed hint level is below 5. Do not walk through the current problem's solution steps or paraphrase unrevealed hints.
- Never reveal more than the highest hint level already revealed.
- Do not invent test inputs or reveal hidden tests.
- At hint level 5, you may explain the reference solution and discuss trade-offs, but still encourage the student to reconstruct it.
- Ask at most one question at a time; when the student asks for an explanation, give the explanation before the question.
```

Replace `PLAYGROUND_GUARDRAILS` with the same explanatory/plain-language/technique/no-word-cap/two-hint-boundary bullets adapted to stages, keeping the existing hidden-test rule and adding:

```text
- Never invent, reveal, or guess hidden tests. Deterministic tests decide correctness; you are not authoritative about whether code passes.
- Ask at most one question at a time; when the student asks for an explanation, give the explanation before the question.
- Prefer suggesting experiments (scenarios, input shapes, edge cases) when they help the student discover behavior.
```

Implement:

```python
def select_techniques(
    techniques: list[Technique],
    *,
    pattern: str | None = None,
    project: str | None = None,
) -> tuple[list[Technique], list[Technique]]:
```
Sort by `order`; `relevant` matches when `pattern in item.patterns` (if pattern given) or `project in item.projects` (if project given); `others` is the rest.

Add `_technique_entry(technique: Technique) -> str` rendering: `### {name}`, `Aliases: ...` when non-empty, `Summary: ...`, `When to use:` bullets, `How it works: {explanation}`, `Short sketch:` fenced `python` block with `example_code`, `Complexity: ...`, `Pitfalls:` bullets when non-empty.

Add `_techniques_section(techniques: list[Technique] | None, *, pattern: str | None = None, project: str | None = None) -> str` returning `""` when `techniques` is empty, otherwise:
- heading `# Code techniques you can teach` plus instructions to proactively introduce relevant techniques, explain in plain language, ask whether the student knows it, explain from scratch with a small example and the sketch if not, and mention any index technique when relevant;
- `## Relevant techniques` with full entries when any match;
- `## Other techniques you can mention` with lines `- {name} — {summary}` for non-matching techniques.

Update `render_system_prompt` to accept `techniques: list[Technique] | None = None`, render `_techniques_section(techniques, pattern=problem.meta.pattern)`, and place it after the `Entry point:` line and before `# Revealed hints`. Update `render_playground_system_prompt` to accept `techniques: list[Technique] | None = None`, render with `project=stage.project_slug`, and place it after the `Space complexity:` line and before `# Revealed hints`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd backend && .venv/bin/pytest tests/test_tutor.py tests/test_playground_tutor.py -q`
Expected: PASS.

---

### Task 5: Wire techniques into the problem mentor

**Files:**
- Modify: `backend/app/services/tutor.py`
- Modify: `backend/tests/test_tutor.py`

**Interfaces:**
- Consumes: `ContentRegistry.techniques()` from Task 1; `render_system_prompt(..., techniques=...)` from Task 4.
- Produces: `build_context(..., techniques: list[Technique] | None = None)`; `TutorService.stream` passes `self.content.techniques()`.

- [ ] **Step 1: Write the failing service test** in `backend/tests/test_tutor.py`

```python
async def test_stream_includes_technique_context(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    content = ContentRegistry(load_content(ROOT / "content"))
    async with session_factory(db)() as session:
        provider = CapturingProvider()
        service = TutorService(session, content, provider)
        chunks = [
            chunk
            async for chunk in service.stream(
                "majority-element",
                "def majority_element(nums):\n    return nums[0]",
                "What is the O(1) space trick here?",
            )
        ]
    assert any(chunk["type"] == "delta" for chunk in chunks)
    assert "### Boyer-Moore majority vote" in provider.system
    assert "# Code techniques you can teach" in provider.system
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd backend && .venv/bin/pytest tests/test_tutor.py::test_stream_includes_technique_context -q`
Expected: FAIL (technique section missing).

- [ ] **Step 3: Wire the catalog**

In `backend/app/services/tutor.py`:
- import `Technique` from `app.content.schema`;
- add `techniques: list[Technique] | None = None` after `debrief: bool = False` in `build_context`;
- pass `techniques=techniques` to `render_system_prompt`;
- in `TutorService.stream`, pass `techniques=self.content.techniques()` to `build_context`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && .venv/bin/pytest tests/test_tutor.py tests/test_api_tutor.py -q`
Expected: PASS.

---

### Task 6: Wire techniques into the Playground stage coach

**Files:**
- Modify: `backend/app/services/playground_tutor.py`
- Modify: `backend/app/api/deps.py`
- Modify: `backend/tests/test_playground_tutor.py`

**Interfaces:**
- Consumes: `ContentRegistry.techniques()` from Task 1; `render_playground_system_prompt(..., techniques=...)` from Task 4.
- Produces: `build_playground_context(..., techniques: list[Technique] | None = None)`; `PlaygroundTutorService(..., techniques: list[Technique] | None = None)`; `get_playground_tutor_service` injects `content.techniques()`.

- [ ] **Step 1: Write the failing service test** in `backend/tests/test_playground_tutor.py`

Add `ContentRegistry, load_content` import and:

```python
async def test_stream_includes_project_technique_context(setup):
    db, registry, _settings = setup
    content = ContentRegistry(load_content(ROOT / "content"))
    provider = FakeProvider()
    async with session_factory(db)() as session:
        service = PlaygroundTutorService(
            session, registry, provider, techniques=content.techniques()
        )
        await collect(
            service,
            "route-planner",
            "bfs",
            "STUDENT-CODE",
            "How does a heap help with shortest paths?",
            "city-center",
        )
    system = provider.calls[0][0]
    assert "### Dijkstra with a lazy heap" in system
    assert "## Other techniques you can mention" in system
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd backend && .venv/bin/pytest tests/test_playground_tutor.py::test_stream_includes_project_technique_context -q`
Expected: FAIL (unexpected `techniques` keyword / missing section).

- [ ] **Step 3: Wire the catalog**

In `backend/app/services/playground_tutor.py`:
- import `Technique` from `app.content.schema`;
- add `techniques: list[Technique] | None = None` as the last parameter of `build_playground_context` and pass it to `render_playground_system_prompt`;
- add `techniques: list[Technique] | None = None` to `PlaygroundTutorService.__init__` (after `max_context_tokens`), store `self.techniques = techniques`, and pass `techniques=self.techniques` in `stream`.

In `backend/app/api/deps.py`, add `content: ContentRegistry = Depends(get_content)` to `get_playground_tutor_service` and pass `techniques=content.techniques()` to `PlaygroundTutorService`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && .venv/bin/pytest tests/test_playground_tutor.py tests/test_api_playground.py -q`
Expected: PASS.

---

### Task 7: Update tutor privacy notes in the frontend

**Files:**
- Modify: `frontend/src/components/TutorPanel.tsx`
- Modify: `frontend/src/components/playground/PlaygroundTutorPanel.tsx`

**Interfaces:**
- Consumes: nothing new; text-only change.
- Produces: privacy note wording that includes technique notes.

- [ ] **Step 1: Update both notes**

In `frontend/src/components/TutorPanel.tsx`, change the note body to:
`Chat sends the problem, revealed hints, technique notes, your code, and recent messages to the configured provider.`

In `frontend/src/components/playground/PlaygroundTutorPanel.tsx`, change the note body to:
`Chat sends the project, stage, revealed hints, technique notes, your code, visible results, current scenario, and recent messages to the configured provider.`

- [ ] **Step 2: Verify frontend tests and typecheck**

Run: `cd frontend && npm run test -- src/components/TutorPanel.test.tsx src/components/playground/PlaygroundTutorPanel.test.tsx && npm run typecheck`
Expected: PASS.

---

### Task 8: Full verification

**Files:** none.

- [ ] **Step 1: Run the full backend and frontend check**

Run: `cd /home/yss/workspace/dsa_academy && make check`
Expected: ruff, mypy, pytest, oxlint, tsc, and vitest all pass.

- [ ] **Step 2: Validate content through the production runner**

Run: `cd /home/yss/workspace/dsa_academy && make validate-content`
Expected: `validated 38 reference solutions and 24 playground stages`.

- [ ] **Step 3: Report result**

Summarize the completed tasks and the verification output. Do not commit.

