import shutil
from pathlib import Path

import pytest
import yaml

from app.content.registry import ContentError, load_content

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
