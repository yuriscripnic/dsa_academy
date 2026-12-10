import pytest

from app.services.runner import ArgCheckSpec, CaseSpec, SubprocessRunner


@pytest.mark.asyncio
async def test_passing_submission():
    result = await SubprocessRunner().run(
        "def add(a, b):\n    return a + b\n", [CaseSpec("one", [1, 2], 3, True)]
    )
    assert result.status == "passed"
    assert result.cases[0].passed is True


@pytest.mark.asyncio
async def test_error_and_wrong_answer_are_distinct():
    error = await SubprocessRunner().run(
        "def f():\n    raise RuntimeError('boom')\n", [CaseSpec("boom", [], None, True)]
    )
    assert error.status == "error"
    wrong = await SubprocessRunner().run(
        "def f():\n    return 1\n", [CaseSpec("x", [], 2, True)]
    )
    assert wrong.status == "failed"


@pytest.mark.asyncio
async def test_timeout_kills_and_keeps_partial_results():
    code = "def f(n):\n    if n == 0:\n        return 1\n    while True:\n        pass\n"
    result = await SubprocessRunner().run(
        code,
        [CaseSpec("ok", [0], 1, True), CaseSpec("loop", [1], None, True)],
        timeout_s=0.5,
    )
    assert result.status == "timeout"
    assert result.duration_ms < 3000
    assert result.cases[0].passed is True


@pytest.mark.asyncio
async def test_prefix_check_accepts_arbitrary_tail():
    code = (
        "def dedupe(a):\n"
        "    write = 1\n"
        "    for read in range(1, len(a)):\n"
        "        if a[read] != a[write - 1]:\n"
        "            a[write] = a[read]\n"
        "            write += 1\n"
        "    return write\n"
    )
    case = CaseSpec(
        "dup",
        [[1, 1, 2, 3, 3]],
        3,
        True,
        (ArgCheckSpec(0, "prefix_using_result", [1, 2, 3]),),
    )
    result = await SubprocessRunner().run(code, [case])
    assert result.status == "passed"


@pytest.mark.asyncio
async def test_output_flood_is_capped():
    result = await SubprocessRunner().run("print('x' * 1_000_000)\n", [])
    assert len(result.stdout.encode()) <= 16 * 1024
