# Python Code Insight Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the problem editor complete names from the whole document and offer common methods after a dot when the receiver type is inferable.

**Architecture:** One CodeMirror `CompletionSource` in a new frontend module merges the Python package's scope source, its built-in/snippet source, and CodeMirror's document-word source. After a dot it switches to a static attribute table selected by a small heuristic that infers the receiver type from literals, annotations, and simple assignments.

**Tech Stack:** React 19, TypeScript 7, CodeMirror 6 (`@uiw/react-codemirror` 4.25.x, `@codemirror/lang-python` 6.2.x), Vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-10-python-code-insight-design.md`

## Global Constraints

- Frontend only: no backend, runner, content, database, or tutor changes.
- No language server, hover, signature help, diagnostics, or type-checking.
- Suggest no attributes when the receiver type is not confidently inferable (`null`, not a guess).
- One deduplicated completion list, capped at 200 options; the scope source wins label conflicts.
- Direct dependencies: `@codemirror/autocomplete` at `^6.20.4` and `@codemirror/language` at `^6.13.1` (both already installed transitively; the new module imports each directly).
- Existing completion keymap and Ctrl+Space behavior stay available.
- No commits until the user asks for them.

## Review Focus

- Cursor immediately after a dot with no partial word (`items.`): the attribute list must open, not a document-word list.
- Whitespace between the dot and the cursor (`items.  `): still treated as attribute position.
- Triple-quoted strings and comments: no completions inside them.
- A receiver name assigned twice or annotated and later reassigned: the latest declaration before the dot decides the type.
- A very long document: the merged list is capped at 200 options and deduplicated, so the popup stays responsive.

---

### Task 1: Receiver inference and attribute tables

**Files:**
- Create: `frontend/src/components/pythonCompletion.ts`
- Test: `frontend/src/components/pythonCompletion.test.ts`

**Interfaces:**
- Produces: `type ReceiverType = "str" | "list" | "dict" | "set" | "tuple"`.
- Produces: `inferReceiverType(doc: string, dotPos: number): ReceiverType | null` — `dotPos` is the index of the `.` character.
- Produces: `attributesFor(type: ReceiverType): Completion[]` where each option is `{ label, type: "method", detail: type }`.

- [ ] **Step 1: Write the failing inference tests**

Create `frontend/src/components/pythonCompletion.test.ts`:

```ts
import { describe, expect, test } from "vitest";

import { attributesFor, inferReceiverType } from "./pythonCompletion";

describe("inferReceiverType", () => {
  test("infers literals", () => {
    expect(inferReceiverType('"abc".', 5)).toBe("str");
    expect(inferReceiverType('[1, 2].', 6)).toBe("list");
    expect(inferReceiverType('{"a": 1}.', 8)).toBe("dict");
    expect(inferReceiverType('{1, 2}.', 6)).toBe("set");
    expect(inferReceiverType('(1, 2).', 6)).toBe("tuple");
  });

  test("infers raw string prefixes and call forms", () => {
    expect(inferReceiverType('r"abc".', 6)).toBe("str");
    expect(inferReceiverType("list(range(3)).", 14)).toBe("list");
    expect(inferReceiverType("dict().", 6)).toBe("dict");
  });

  test("uses the latest annotation before the dot", () => {
    const doc = "items: list[int] = []\nitems.";
    expect(inferReceiverType(doc, doc.length - 1)).toBe("list");
  });

  test("falls back to the latest simple assignment", () => {
    const doc = "items = [1, 2]\nitems.";
    expect(inferReceiverType(doc, doc.length - 1)).toBe("list");
  });

  test("the latest assignment wins", () => {
    const doc = "value = []\nvalue = {}\nvalue.";
    expect(inferReceiverType(doc, doc.length - 1)).toBe("dict");
  });

  test("returns null when the receiver is unknown", () => {
    expect(inferReceiverType("mystery.", 7)).toBeNull();
    expect(inferReceiverType("items.", 5)).toBeNull();
  });
});
```

```ts
describe("attributesFor", () => {
  test("each type gets its own methods and detail", () => {
    const listLabels = attributesFor("list").map((option) => option.label);
    expect(listLabels).toContain("append");
    expect(listLabels).not.toContain("get");
    expect(attributesFor("list")[0].detail).toBe("list");
    expect(attributesFor("dict").map((option) => option.label)).toContain("get");
    expect(attributesFor("str").map((option) => option.label)).toContain("upper");
    expect(attributesFor("set").map((option) => option.label)).toContain("add");
    expect(attributesFor("tuple").map((option) => option.label)).toContain("count");
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd frontend && npm run test -- src/components/pythonCompletion.test.ts`
Expected: FAIL — cannot resolve `./pythonCompletion`.

- [ ] **Step 3: Implement the module**

Create `frontend/src/components/pythonCompletion.ts`. Tables and helpers:

```ts
import type { Completion } from "@codemirror/autocomplete";

export type ReceiverType = "str" | "list" | "dict" | "set" | "tuple";

const METHODS: Record<ReceiverType, string[]> = {
  str: ["upper", "lower", "strip", "split", "join", "startswith", "endswith", "replace", "find", "count", "format", "encode", "isdigit", "isalpha"],
  list: ["append", "extend", "insert", "pop", "remove", "index", "count", "sort", "reverse", "copy", "clear"],
  dict: ["get", "keys", "values", "items", "pop", "setdefault", "update", "copy", "clear"],
  set: ["add", "discard", "remove", "union", "intersection", "difference", "issubset", "issuperset", "copy", "clear"],
  tuple: ["count", "index"],
};

export function attributesFor(type: ReceiverType): Completion[] {
  return METHODS[type].map((label) => ({ label, type: "method", detail: type }));
}

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

function matchingOpen(text: string, closeIndex: number): number {
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  const open = pairs[text[closeIndex]];
  let depth = 0;
  for (let index = closeIndex; index >= 0; index -= 1) {
    if (text[index] === text[closeIndex]) depth += 1;
    if (text[index] === open) {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

function hasTopLevelColon(text: string): boolean {
  let depth = 0;
  let quote: string | null = null;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === "\\") index += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === "(" || char === "[" || char === "{") depth += 1;
    else if (char === ")" || char === "]" || char === "}") depth -= 1;
    else if (char === ":" && depth === 1) return true;
  }
  return false;
}

const CALL_TYPES = new Set<ReceiverType>(["str", "list", "dict", "set", "tuple"]);

function inferExpression(text: string): ReceiverType | null {
  const trimmed = text.trimEnd();
  if (!trimmed) return null;
  const last = trimmed[trimmed.length - 1];
  if (last === '"' || last === "'") {
    return trimmed.trimStart().match(/^[rbufRBUF]{0,2}["']/) ? "str" : null;
  }
  if (last === "]") return "list";
  if (last === "}") return hasTopLevelColon(trimmed) ? "dict" : "set";
  if (last === ")") {
    const open = matchingOpen(trimmed, trimmed.length - 1);
    if (open < 0) return null;
    const name = trimmed.slice(0, open).match(/([A-Za-z_][A-Za-z0-9_]*)\s*$/)?.[1];
    return name && CALL_TYPES.has(name as ReceiverType) ? (name as ReceiverType) : "tuple";
  }
  return null;
}

export function inferReceiverType(doc: string, dotPos: number): ReceiverType | null {
  const before = doc.slice(0, dotPos);
  const direct = inferExpression(before);
  if (direct) return direct;

  const name = before.trimEnd().match(/([A-Za-z_][A-Za-z0-9_]*)$/)?.[1];
  if (!name || !IDENTIFIER.test(name)) return null;

  const annotation = [...before.matchAll(new RegExp(`\\b${name}\\s*:\\s*([A-Za-z_][A-Za-z0-9_]*)`, "g"))].at(-1)?.[1];
  if (annotation && CALL_TYPES.has(annotation as ReceiverType)) return annotation as ReceiverType;

  const assignment = [...before.matchAll(new RegExp(`\\b${name}\\s*=\\s*([^\\n]*)`, "g"))].at(-1)?.[1];
  return assignment ? inferExpression(assignment) : null;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd frontend && npm run test -- src/components/pythonCompletion.test.ts`
Expected: PASS (9 tests).

---

### Task 2: The merged completion source

**Files:**
- Modify: `frontend/src/components/pythonCompletion.ts`
- Test: `frontend/src/components/pythonCompletion.test.ts`

**Interfaces:**
- Consumes: `inferReceiverType` and `attributesFor` from Task 1.
- Produces: `pythonCompletions: CompletionSource`.
- Uses: `localCompletionSource`, `globalCompletion`, `completeAnyWord`, and `syntaxTree`.

- [ ] **Step 1: Write the failing source tests**

Cover: a `with ... as` name, an `except ... as` name, annotated-list attributes,
literal attributes, an unknown receiver returning null, deduplication, no
completions inside strings/comments, and a 200-option cap.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd frontend && npm run test -- src/components/pythonCompletion.test.ts`
Expected: FAIL — `pythonCompletions` is not exported.

- [ ] **Step 3: Implement `pythonCompletions`**

After a dot, infer the receiver and return its filtered methods; otherwise merge
`localCompletionSource`, `globalCompletion`, and `completeAnyWord`, deduplicate by
label, cap at 200, and return `null` inside strings or comments.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd frontend && npm run test -- src/components/pythonCompletion.test.ts`
Expected: PASS.

---

### Task 3: Editor integration and verification

**Files:**
- Modify: `frontend/src/components/CodeEditor.tsx`
- Modify: `frontend/package.json`

- [ ] **Step 1: Install the source**

Set `basicSetup={{ autocompletion: false }}` and add
`autocompletion({ override: [pythonCompletions] })` next to `python()`.
Add `@codemirror/autocomplete` and `@codemirror/language` as direct dependencies.

- [ ] **Step 2: Run the frontend gate**

Run: `cd frontend && npm run lint && npm run typecheck && npm run test && npm run build`
Expected: exit 0.


