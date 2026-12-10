import {
  completeAnyWord,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";
import { globalCompletion, localCompletionSource } from "@codemirror/lang-python";
import { syntaxTree } from "@codemirror/language";

export type ReceiverType = "str" | "list" | "dict" | "set" | "tuple";

const METHODS: Record<ReceiverType, string[]> = {
  str: [
    "upper", "lower", "strip", "split", "join", "startswith", "endswith",
    "replace", "find", "count", "format", "encode", "isdigit", "isalpha",
  ],
  list: [
    "append", "extend", "insert", "pop", "remove", "index", "count", "sort",
    "reverse", "copy", "clear",
  ],
  dict: [
    "get", "keys", "values", "items", "pop", "setdefault", "update", "copy",
    "clear",
  ],
  set: [
    "add", "discard", "remove", "union", "intersection", "difference",
    "issubset", "issuperset", "copy", "clear",
  ],
  tuple: ["count", "index"],
};

export function attributesFor(type: ReceiverType): Completion[] {
  return METHODS[type].map((label) => ({ label, type: "method", detail: type }));
}

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const CALL_TYPES = new Set<ReceiverType>(["str", "list", "dict", "set", "tuple"]);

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
    return name && CALL_TYPES.has(name as ReceiverType)
      ? (name as ReceiverType)
      : "tuple";
  }
  return null;
}

export function inferReceiverType(
  doc: string,
  dotPos: number,
): ReceiverType | null {
  const before = doc.slice(0, dotPos);
  const direct = inferExpression(before);
  if (direct) return direct;

  const name = before.trimEnd().match(/([A-Za-z_][A-Za-z0-9_]*)$/)?.[1];
  if (!name || !IDENTIFIER.test(name)) return null;

  const annotation = [
    ...before.matchAll(
      new RegExp(`\\b${name}\\s*:\\s*([A-Za-z_][A-Za-z0-9_]*)`, "g"),
    ),
  ].at(-1)?.[1];
  if (annotation && CALL_TYPES.has(annotation as ReceiverType)) {
    return annotation as ReceiverType;
  }

  const assignment = [
    ...before.matchAll(new RegExp(`\\b${name}\\s*=\\s*([^\\n]*)`, "g")),
  ].at(-1)?.[1];
  return assignment ? inferExpression(assignment) : null;
}

const WORD = /[A-Za-z_][A-Za-z0-9_]*/;
const VALID = /^[A-Za-z_][A-Za-z0-9_]*$/;

function insideStringOrComment(context: CompletionContext): boolean {
  const tree = syntaxTree(context.state);
  type NodeLike = { name: string; parent: NodeLike | null };
  let node: NodeLike | null = tree.resolveInner(context.pos, -1);
  while (node) {
    if (/String|Comment/.test(node.name)) return true;
    node = node.parent;
  }
  return false;
}

export const pythonCompletions: CompletionSource = async (context) => {
  if (insideStringOrComment(context)) return null;

  const dot = context.matchBefore(/\.\s*([A-Za-z_][A-Za-z0-9_]*)?$/);
  if (dot) {
    const receiver = inferReceiverType(context.state.doc.toString(), dot.from);
    if (!receiver) return null;
    const partial = context.state
      .sliceDoc(dot.from + 1, context.pos)
      .trimStart();
    return {
      from: context.pos - partial.length,
      options: attributesFor(receiver).filter((option) =>
        option.label.startsWith(partial),
      ),
      validFor: VALID,
    } satisfies CompletionResult;
  }

  const word = context.matchBefore(WORD);
  if (!context.explicit && !word) return null;

  const sources = await Promise.all([
    localCompletionSource(context),
    globalCompletion(context),
    completeAnyWord(context),
  ]);
  const options: Completion[] = [];
  const seen = new Set<string>();
  for (const result of sources) {
    for (const option of result?.options ?? []) {
      if (!seen.has(option.label)) {
        seen.add(option.label);
        options.push(option);
      }
    }
  }
  if (options.length === 0) return null;
  return {
    from: word?.from ?? context.pos,
    options: options.slice(0, 200),
    validFor: VALID,
  } satisfies CompletionResult;
};
