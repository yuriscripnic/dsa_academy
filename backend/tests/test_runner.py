import tempfile
from pathlib import Path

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


@pytest.mark.asyncio
async def test_large_allocation_is_contained():
    code = (
        "def f():\n"
        "    data = bytearray(1024 * 1024 * 1024)\n"
        "    return 1\n"
    )
    result = await SubprocessRunner().run(
        code, [CaseSpec("big", [], 1, True)], timeout_s=3
    )
    assert result.status == "error"


@pytest.mark.asyncio
async def test_temp_directory_is_cleaned(monkeypatch):
    created: list[str] = []
    real_mkdtemp = tempfile.mkdtemp

    def tracking_mkdtemp(prefix: str | None = None) -> str:
        path = real_mkdtemp(prefix=prefix)
        created.append(path)
        return path

    monkeypatch.setattr(tempfile, "mkdtemp", tracking_mkdtemp)
    await SubprocessRunner().run(
        "def f():\n    return 1\n", [CaseSpec("x", [], 1, True)]
    )
    assert created and not Path(created[0]).exists()


@pytest.mark.asyncio
async def test_solution_can_import_playground_support():
    code = (
        "from playground_support import emit_event\n"
        "def double(n):\n"
        "    emit_event('noop', ids=[n])\n"
        "    return n * 2\n"
    )
    result = await SubprocessRunner().run(
        code, [CaseSpec(name="two", args=[2], expected=4, visible=True)]
    )
    assert result.status == "passed"


@pytest.mark.asyncio
async def test_import_error_is_reported_as_fatal():
    result = await SubprocessRunner().run(
        "import definitely_missing_module\n\ndef f():\n    return 1\n",
        [CaseSpec("x", [], 1, True)],
    )
    assert result.status == "error"
    assert result.fatal is not None
    assert result.fatal["fatal"] == "ModuleNotFoundError"
    assert "definitely_missing_module" in result.fatal["message"]


@pytest.mark.asyncio
async def test_runtime_error_includes_sanitized_traceback():
    code = "def f(x):\n    return 10 / x\n"
    result = await SubprocessRunner().run(
        code, [CaseSpec("zero", [0], None, True)]
    )
    tb = result.cases[0].traceback
    assert tb is not None
    assert "ZeroDivisionError" in tb
    assert 'File "solution.py", line 2' in tb
    assert "harness.py" not in tb
    assert "/tmp/" not in tb


@pytest.mark.asyncio
async def test_syntax_error_fatal_includes_traceback():
    result = await SubprocessRunner().run(
        "def f(:\n    return 1\n", [CaseSpec("x", [], 1, True)]
    )
    assert result.status == "error"
    assert result.fatal is not None
    tb = result.fatal["traceback"]
    assert "SyntaxError" in tb
    assert "solution.py" in tb
    assert "harness.py" not in tb
    assert "/tmp/" not in tb


@pytest.mark.asyncio
async def test_deep_recursion_traceback_is_bounded():
    code = "def f(n):\n    return f(n + 1)\n"
    result = await SubprocessRunner().run(
        code, [CaseSpec("boom", [0], None, True)]
    )
    tb = result.cases[0].traceback
    assert tb is not None
    assert "RecursionError" in tb
    assert "solution.py" in tb
    assert len(tb) <= 8000 + len("\n... (traceback truncated)")


@pytest.mark.asyncio
async def test_traceback_is_capped_with_truncation_suffix():
    code = "def f():\n    raise ValueError('x' * 9000)\n"
    result = await SubprocessRunner().run(
        code, [CaseSpec("boom", [], None, True)]
    )
    tb = result.cases[0].traceback
    assert tb is not None
    assert tb.endswith("\n... (traceback truncated)")
    assert len(tb) == 8000 + len("\n... (traceback truncated)")
