from pathlib import Path

from app.content.registry import load_content

ROOT = Path(__file__).resolve().parents[2]
EXPECTED = {
    "pair-sum-indices",
    "first-unique-char",
    "can-construct-ransom-note",
    "group-anagrams",
    "longest-consecutive-sequence",
    "count-subarrays-sum-k",
    "majority-element",
    "top-k-frequent",
    "sorted-pair-sum",
    "remove-duplicates-sorted",
    "merge-sorted-arrays",
    "three-sum-zero",
    "container-most-water",
    "trap-rain-water",
    "max-sum-fixed-window",
    "minimum-size-subarray-sum",
    "longest-unique-substring",
    "longest-repeating-char-replacement",
    "permutation-in-string",
    "minimum-window-substring",
    "binary-search-index",
    "first-last-position",
    "search-rotated-array",
    "find-min-rotated",
    "minimum-rate-to-finish",
    "median-two-sorted",
    "valid-parentheses",
    "next-greater-element",
    "eval-rpn",
    "daily-temperatures",
    "decode-string",
    "largest-rectangle-histogram",
    "climb-stairs",
    "max-subarray",
    "house-robber",
    "coin-change",
    "longest-increasing-subsequence",
    "edit-distance",
}


def test_inventory_and_completeness():
    bundle = load_content(ROOT / "content")
    assert set(bundle.problems) == EXPECTED
    for problem in bundle.problems.values():
        assert len(problem.hints) == 4, problem.meta.slug
        assert sum(case.visible for case in problem.tests) >= 2, problem.meta.slug
        assert sum(not case.visible for case in problem.tests) >= 4, problem.meta.slug
