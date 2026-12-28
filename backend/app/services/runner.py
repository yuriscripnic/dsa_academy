"""Sandboxed subprocess runner for student code."""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import signal
import sys
import tempfile
import time
from collections.abc import AsyncIterator, Mapping, Sequence
from contextlib import asynccontextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal, Protocol

from app.services.harness_source import HARNESS_SOURCE

MAX_CODE_BYTES = 64 * 1024
OUTPUT_CAP = 16 * 1024
CPU_LIMIT_SECONDS = 4

RunStatus = Literal["passed", "failed", "error", "timeout"]


@dataclass(frozen=True)
class ArgCheckSpec:
    arg_index: int
    compare: str
    expected: Any


@dataclass(frozen=True)
class CaseSpec:
    name: str
    args: list[Any]
    expected: Any
    visible: bool
    check_args_after: tuple[ArgCheckSpec, ...] = ()
    function_name: str | None = None


@dataclass
class CaseResult:
    name: str
    visible: bool
    passed: bool
    duration_ms: int
    error_type: str | None = None
    error_message: str | None = None
    expected: Any | None = None
    actual: Any | None = None
    traceback: str | None = None


@dataclass
class IsolatedOutcome:
    returncode: int | None
    timed_out: bool
    stdout: str
    stderr: str
    files: dict[str, str]


@dataclass
class RunResult:
    status: RunStatus
    cases: list[CaseResult]
    duration_ms: int
    stdout: str
    stderr: str
    fatal: dict[str, Any] | None = None


class CodeRunner(Protocol):
    async def run(
        self, code: str, cases: Sequence[CaseSpec], *, timeout_s: float = 8.0
    ) -> RunResult: ...


_LOOP_SEMAPHORES: dict[asyncio.AbstractEventLoop, asyncio.Semaphore] = {}


def _semaphore() -> asyncio.Semaphore:
    loop = asyncio.get_running_loop()
    semaphore = _LOOP_SEMAPHORES.get(loop)
    if semaphore is None:
        semaphore = asyncio.Semaphore(2)
        _LOOP_SEMAPHORES[loop] = semaphore
    return semaphore


@asynccontextmanager
async def runner_slot() -> AsyncIterator[None]:
    async with _semaphore():
        yield


def _apply_limits() -> None:
    import resource

    resource.setrlimit(resource.RLIMIT_CPU, (CPU_LIMIT_SECONDS, CPU_LIMIT_SECONDS))
    resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024, 512 * 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_NOFILE, (64, 64))
    resource.setrlimit(resource.RLIMIT_FSIZE, (1024 * 1024, 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))


async def _read_capped(stream: asyncio.StreamReader | None) -> str:
    if stream is None:
        return ""
    chunks: list[bytes] = []
    size = 0
    while True:
        chunk = await stream.read(4096)
        if not chunk:
            break
        if size < OUTPUT_CAP:
            keep = chunk[: OUTPUT_CAP - size]
            chunks.append(keep)
            size += len(keep)
    return b"".join(chunks).decode("utf-8", "replace")


def _kill_group(process: asyncio.subprocess.Process) -> None:
    try:
        os.killpg(os.getpgid(process.pid), signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        pass


async def run_isolated(
    files: Mapping[str, str],
    entry: str,
    output_files: Sequence[str] = (),
    *,
    timeout_s: float = 8.0,
) -> IsolatedOutcome:
    temp_dir = tempfile.mkdtemp(prefix="dsa-run-")
    work = Path(temp_dir)
    try:
        for name, content in files.items():
            target = work / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding="utf-8")
        env = {
            "PATH": os.environ.get("PATH", "/usr/bin:/bin"),
            "PYTHONHASHSEED": "0",
            "PYTHONDONTWRITEBYTECODE": "1",
            "LANG": "C.UTF-8",
            "LC_ALL": "C.UTF-8",
        }
        process = await asyncio.create_subprocess_exec(
            sys.executable,
            "-I",
            entry,
            cwd=temp_dir,
            env=env,
            stdin=asyncio.subprocess.DEVNULL,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            start_new_session=True,
            preexec_fn=_apply_limits,
        )
        stdout_task = asyncio.create_task(_read_capped(process.stdout))
        stderr_task = asyncio.create_task(_read_capped(process.stderr))
        timed_out = False
        try:
            await asyncio.wait_for(process.wait(), timeout=timeout_s)
        except TimeoutError:
            timed_out = True
            _kill_group(process)
            await process.wait()
        stdout = await stdout_task
        stderr = await stderr_task
        output: dict[str, str] = {}
        for name in output_files:
            path = work / name
            if path.exists():
                output[name] = path.read_text(encoding="utf-8", errors="replace")
        return IsolatedOutcome(
            returncode=process.returncode,
            timed_out=timed_out,
            stdout=stdout,
            stderr=stderr,
            files=output,
        )
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


def _case_payload(cases: Sequence[CaseSpec]) -> list[dict[str, Any]]:
    return [
        {
            "name": case.name,
            "args": case.args,
            "expected": case.expected,
            "visible": case.visible,
            "function_name": case.function_name,
            "check_args_after": [
                {
                    "arg_index": check.arg_index,
                    "compare": check.compare,
                    "expected": check.expected,
                }
                for check in case.check_args_after
            ],
        }
        for case in cases
    ]


class SubprocessRunner:
    async def run(
        self, code: str, cases: Sequence[CaseSpec], *, timeout_s: float = 8.0
    ) -> RunResult:
        if len(code.encode("utf-8")) > MAX_CODE_BYTES:
            raise ValueError("solution code exceeds 64 KiB")
        async with runner_slot():
            return await self._execute(code, cases, timeout_s)

    async def _execute(
        self, code: str, cases: Sequence[CaseSpec], timeout_s: float
    ) -> RunResult:
        started = time.perf_counter()
        outcome = await run_isolated(
            {
                "solution.py": code,
                "harness.py": HARNESS_SOURCE,
                "cases.json": json.dumps(_case_payload(cases)),
            },
            "harness.py",
            ["results.jsonl"],
            timeout_s=timeout_s,
        )
        results, fatal = self._parse_results(outcome.files.get("results.jsonl", ""))
        status = self._status(
            outcome.returncode, outcome.timed_out, cases, results, fatal
        )
        return RunResult(
            status=status,
            cases=results,
            duration_ms=int((time.perf_counter() - started) * 1000),
            stdout=outcome.stdout,
            stderr=outcome.stderr,
            fatal=fatal,
        )

    @staticmethod
    def _parse_results(text: str) -> tuple[list[CaseResult], dict[str, Any] | None]:
        results: list[CaseResult] = []
        fatal: dict[str, Any] | None = None
        for line in text.splitlines():
            if not line.strip():
                continue
            try:
                payload = json.loads(line)
            except json.JSONDecodeError:
                continue
            if "fatal" in payload:
                fatal = payload
                continue
            results.append(
                CaseResult(
                    name=str(payload.get("name", "?")),
                    visible=bool(payload.get("visible", False)),
                    passed=bool(payload.get("passed", False)),
                    duration_ms=int(payload.get("duration_ms", 0)),
                    error_type=payload.get("error_type"),
                    error_message=payload.get("error_message"),
                    expected=payload.get("expected"),
                    actual=payload.get("actual"),
                    traceback=payload.get("traceback"),
                )
            )
        return results, fatal

    @staticmethod
    def _status(
        returncode: int | None,
        timed_out: bool,
        cases: Sequence[CaseSpec],
        results: Sequence[CaseResult],
        fatal: dict[str, Any] | None,
    ) -> RunStatus:
        killed = returncode in (-signal.SIGKILL, -signal.SIGXCPU)
        if timed_out or (killed and len(results) < len(cases)):
            return "timeout"
        if fatal or returncode != 0 or any(case.error_type for case in results):
            return "error"
        if len(results) < len(cases):
            return "error"
        if not cases or all(case.passed for case in results):
            return "passed"
        return "failed"
