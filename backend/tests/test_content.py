import shutil
from pathlib import Path

import pytest
import yaml

from app.content.registry import ContentError, ContentRegistry, load_content

ROOT = Path(__file__).resolve().parents[2]


def test_loads_seed_content():
    bundle = load_content(ROOT / "content")
    assert set(bundle.patterns) == {
        "arrays-hash-maps",
        "two-pointers",
        "sliding-window",
        "binary-search",
        "stack-monotonic",
        "dynamic-programming",
    }
    assert len(bundle.problems) == 38
    assert len(bundle.patterns["sliding-window"].notes) == 3
    assert {"pair-sum-indices", "sorted-pair-sum"} <= set(bundle.problems)
    problem = bundle.problems["pair-sum-indices"]
    assert problem.meta.function_name == "pair_sum_indices"
    assert [hint.level for hint in problem.hints] == [1, 2, 3, 4]
    assert sum(case.visible for case in problem.tests) == 2
    assert sum(not case.visible for case in problem.tests) >= 4


def test_rejects_missing_hint_level(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    (content / "problems/arrays-hash-maps/pair-sum-indices/hints.yaml").write_text(
        "hints:\n  - level: 1\n    text: only one hint\n"
    )
    with pytest.raises(ContentError, match="pair-sum-indices"):
        load_content(content)


def test_rejects_case_arity_mismatch(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    path = content / "problems/arrays-hash-maps/pair-sum-indices/tests.yaml"
    data = yaml.safe_load(path.read_text())
    data["cases"][0]["args"] = data["cases"][0]["args"][:1]
    path.write_text(yaml.safe_dump(data))
    with pytest.raises(ContentError, match="arity"):
        load_content(content)


def test_rejects_quiz_without_all_option_kinds(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    path = content / "quizzes/sliding-window.yaml"
    data = yaml.safe_load(path.read_text())
    data["questions"][0]["options"][0]["kind"] = "interview"
    path.write_text(yaml.safe_dump(data))
    with pytest.raises(ContentError, match="exactly one wrong"):
        load_content(content)


def test_rejects_non_json_case_value(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    path = content / "problems/arrays-hash-maps/pair-sum-indices/tests.yaml"
    data = yaml.safe_load(path.read_text())
    data["cases"][0]["args"][0] = yaml.safe_load("2026-12-01")
    path.write_text(yaml.safe_dump(data))
    with pytest.raises(ContentError, match="JSON"):
        load_content(content)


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
