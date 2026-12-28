"""Harness source executed inside the isolated subprocess."""

HARNESS_SOURCE = r'''
import copy
import importlib.util
import json
import os
import sys
import time
import traceback
import types

HERE = os.path.dirname(os.path.abspath(__file__))
RESULTS = os.path.join(HERE, "results.jsonl")
MAX_TRACEBACK_CHARS = 8000


def format_traceback(exc):
    try:
        te = traceback.TracebackException.from_exception(exc)

        def filter_chain(item):
            frames = [
                frame
                for frame in item.stack
                if os.path.basename(frame.filename) == "solution.py"
            ]
            item.stack = traceback.StackSummary.from_list(frames)
            if item.__cause__ is not None:
                filter_chain(item.__cause__)
            if item.__context__ is not None:
                filter_chain(item.__context__)

        filter_chain(te)
        text = (
            "".join(te.format())
            .replace(HERE + os.sep, "")
            .replace(HERE, "")
        )
    except Exception:
        text = f"{type(exc).__name__}: {exc}"
    if len(text) > MAX_TRACEBACK_CHARS:
        text = text[:MAX_TRACEBACK_CHARS] + "\n... (traceback truncated)"
    return text


def emit(payload):
    with open(RESULTS, "a", encoding="utf-8") as handle:
        handle.write(json.dumps(payload, default=str) + "\n")
        handle.flush()


def load_solution():
    if "playground_support" not in sys.modules:
        support = types.ModuleType("playground_support")

        def emit_event(*args, **kwargs):
            return None

        support.emit_event = emit_event
        sys.modules["playground_support"] = support
    path = os.path.join(HERE, "solution.py")
    spec = importlib.util.spec_from_file_location("student_solution", path)
    if spec is None or spec.loader is None:
        raise RuntimeError("cannot load solution.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules["student_solution"] = module
    spec.loader.exec_module(module)
    return module


def discover(module):
    names = [
        name
        for name, value in vars(module).items()
        if not name.startswith("_")
        and callable(value)
        and getattr(value, "__module__", None) == module.__name__
    ]
    if not names:
        raise RuntimeError("no public function found in solution.py")
    return names[0]


def check(case, result, args):
    if result != case["expected"]:
        return False
    for extra in case.get("check_args_after") or []:
        index = extra["arg_index"]
        if extra["compare"] == "prefix_using_result":
            if not isinstance(result, int) or isinstance(result, bool):
                return False
            if args[index][:result] != extra["expected"]:
                return False
        elif args[index] != extra["expected"]:
            return False
    return True


def main():
    with open(os.path.join(HERE, "cases.json"), encoding="utf-8") as handle:
        cases = json.load(handle)
    module = load_solution()
    function_name = next(
        (case.get("function_name") for case in cases if case.get("function_name")),
        None,
    )
    function = getattr(module, function_name) if function_name else getattr(module, discover(module))
    for case in cases:
        args = copy.deepcopy(case["args"])
        started = time.perf_counter()
        payload = {"name": case["name"], "visible": case["visible"], "passed": False}
        try:
            result = function(*args)
            payload["passed"] = check(case, result, args)
            payload["actual"] = result
            payload["expected"] = case["expected"]
        except BaseException as exc:
            payload["error_type"] = type(exc).__name__
            payload["error_message"] = str(exc)[:2000]
            payload["traceback"] = format_traceback(exc)
            payload["expected"] = case["expected"]
        payload["duration_ms"] = int((time.perf_counter() - started) * 1000)
        emit(payload)


if __name__ == "__main__":
    try:
        main()
    except BaseException as exc:
        emit(
            {
                "fatal": type(exc).__name__,
                "message": str(exc)[:2000],
                "traceback": format_traceback(exc),
            }
        )
        traceback.print_exc()
        sys.exit(1)
'''
