import { python } from "@codemirror/lang-python";
import { indentUnit } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import {
  deleteCharBackward,
  insertNewlineAndIndent,
  indentWithTab,
} from "@codemirror/commands";
import { EditorView, keymap } from "@codemirror/view";
import { afterEach, expect, test } from "vitest";

import { runToolbarCommand } from "./editorCommands";

let view: EditorView | null = null;

function makeView(doc: string, cursor: number) {
  const parent = document.createElement("div");
  document.body.appendChild(parent);
  view = new EditorView({
    state: EditorState.create({
      doc,
      selection: { anchor: cursor },
      extensions: [
        python(),
        indentUnit.of("    "),
        EditorState.tabSize.of(4),
        keymap.of([indentWithTab]),
      ],
    }),
    parent,
  });
  return view;
}

afterEach(() => {
  view?.destroy();
  view = null;
  document.body.innerHTML = "";
});

test("enter after a colon auto-indents four spaces", () => {
  const doc = "def f():";
  const editor = makeView(doc, doc.length);
  expect(insertNewlineAndIndent(editor)).toBe(true);
  expect(editor.state.doc.toString()).toBe("def f():\n    ");
});

test("enter inside a nested block keeps four-space levels", () => {
  const doc = "def f():\n    if x:";
  const editor = makeView(doc, doc.length);
  expect(insertNewlineAndIndent(editor)).toBe(true);
  expect(editor.state.doc.toString()).toBe(`${doc}\n        `);
});

test("tab indents with four spaces and shift-tab outdents", () => {
  const editor = makeView("x = 1\n", 0);
  expect(runToolbarCommand(editor, "indent")).toBe(true);
  expect(editor.state.doc.toString()).toBe("    x = 1\n");
  expect(runToolbarCommand(editor, "outdent")).toBe(true);
  expect(editor.state.doc.toString()).toBe("x = 1\n");
});

test("backspace at the start of an indented line outdents one level", () => {
  const doc = "def f():\n    pass\n";
  const editor = makeView(doc, "def f():\n    ".length);
  expect(deleteCharBackward(editor)).toBe(true);
  expect(editor.state.doc.toString()).toBe("def f():\npass\n");
});

test("multi-line paste keeps the pasted indentation", () => {
  const editor = makeView("", 0);
  const pasted = "def g():\n    if x:\n        return 1\n";
  editor.dispatch(editor.state.replaceSelection(pasted));
  expect(editor.state.doc.toString()).toBe(pasted);
});
