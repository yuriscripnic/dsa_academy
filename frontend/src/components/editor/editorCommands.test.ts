import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { indentUnit } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { afterEach, expect, test } from "vitest";

import {
  TOOLBAR_CONTROLS,
  insertPair,
  insertText,
  moveCursor,
  runToolbarCommand,
  type ToolbarCommandId,
} from "./editorCommands";

const views: EditorView[] = [];

function createView(doc: string, selection?: { anchor: number; head?: number }): EditorView {
  const state = EditorState.create({
    doc,
    selection,
    extensions: [
      indentUnit.of("    "),
      history(),
      keymap.of([...defaultKeymap, ...historyKeymap]),
    ],
  });
  const parent = document.createElement("div");
  document.body.appendChild(parent);
  const view = new EditorView({ state, parent });
  views.push(view);
  return view;
}

afterEach(() => {
  for (const view of views.splice(0)) {
    view.destroy();
  }
  document.body.innerHTML = "";
});

function selectedText(view: EditorView): string {
  const range = view.state.selection.main;
  return view.state.sliceDoc(range.from, range.to);
}

test("insertPair inserts pair at collapsed cursor and supports nesting", () => {
  const view = createView("");
  insertPair(view, "(", ")");
  expect(view.state.doc.toString()).toBe("()");
  expect(view.state.selection.main.head).toBe(1);
  insertPair(view, "[", "]");
  expect(view.state.doc.toString()).toBe("([])");
  expect(view.state.selection.main.head).toBe(2);
});

test("insertPair wraps a non-empty selection and keeps it selected", () => {
  const view = createView("abc", { anchor: 0, head: 3 });
  insertPair(view, "(", ")");
  expect(view.state.doc.toString()).toBe("(abc)");
  expect(view.state.selection.main.from).toBe(1);
  expect(view.state.selection.main.to).toBe(4);
  expect(selectedText(view)).toBe("abc");
});

test("insertText replaces selections or inserts at cursor", () => {
  const selected = createView("abc", { anchor: 0, head: 3 });
  insertText(selected, ")");
  expect(selected.state.doc.toString()).toBe(")");

  const collapsed = createView("ab", { anchor: 1 });
  insertText(collapsed, "==");
  expect(collapsed.state.doc.toString()).toBe("a==b");
  expect(collapsed.state.selection.main.head).toBe(3);
});

test("indent and outdent apply to collapsed line and multi-line selection", () => {
  const single = createView("x = 1", { anchor: 2 });
  expect(runToolbarCommand(single, "indent")).toBe(true);
  expect(single.state.doc.toString()).toBe("    x = 1");
  expect(runToolbarCommand(single, "outdent")).toBe(true);
  expect(single.state.doc.toString()).toBe("x = 1");

  const multi = createView("a\nb", { anchor: 0, head: 3 });
  expect(runToolbarCommand(multi, "indent")).toBe(true);
  expect(multi.state.doc.toString()).toBe("    a\n    b");
  expect(runToolbarCommand(multi, "outdent")).toBe(true);
  expect(multi.state.doc.toString()).toBe("a\nb");
});

test("moveCursor moves collapsed cursor and collapses selections", () => {
  const view = createView("abcd", { anchor: 1 });
  moveCursor(view, "left");
  expect(view.state.selection.main.head).toBe(0);
  moveCursor(view, "right");
  expect(view.state.selection.main.head).toBe(1);

  view.dispatch({ selection: { anchor: 3, head: 1 } });
  moveCursor(view, "left");
  expect(view.state.selection.main.head).toBe(1);
  expect(view.state.selection.main.empty).toBe(true);

  view.dispatch({ selection: { anchor: 1, head: 3 } });
  moveCursor(view, "right");
  expect(view.state.selection.main.head).toBe(3);
  expect(view.state.selection.main.empty).toBe(true);
});

test("moveCursor moves up and down across lines", () => {
  const view = createView("ab\ncd", { anchor: 5 });
  expect(moveCursor(view, "up")).toBe(true);
  expect(view.state.selection.main.head).toBe(2);
  expect(moveCursor(view, "down")).toBe(true);
  expect(view.state.selection.main.head).toBe(5);

  view.dispatch({ selection: { anchor: 0, head: 5 } });
  moveCursor(view, "up");
  expect(view.state.selection.main.head).toBe(2);
  expect(view.state.selection.main.empty).toBe(true);
});

test("undo reverts the last edit and redo reapplies it", () => {
  const view = createView("");
  insertText(view, "a");
  moveCursor(view, "left");
  insertText(view, "b");
  expect(view.state.doc.toString()).toBe("ba");
  expect(runToolbarCommand(view, "undo")).toBe(true);
  expect(view.state.doc.toString()).toBe("a");
  expect(runToolbarCommand(view, "redo")).toBe(true);
  expect(view.state.doc.toString()).toBe("ba");
});

test.each<[ToolbarCommandId, string, string, number]>([
  ["paren", "", "()", 1],
  ["bracket", "", "[]", 1],
  ["brace", "", "{}", 1],
  ["doubleQuote", "", '""', 1],
  ["singleQuote", "", "''", 1],
  ["closeParen", "", ")", 1],
  ["closeBracket", "", "]", 1],
  ["closeBrace", "", "}", 1],
  ["colon", "", ":", 1],
  ["underscore", "", "_", 1],
  ["equals", "", "=", 1],
  ["equalsEquals", "", "==", 2],
  ["arrow", "", "->", 2],
])("runToolbarCommand(%s) inserts the expected symbol", (id, initial, expected, cursor) => {
  const view = createView(initial);
  expect(runToolbarCommand(view, id)).toBe(true);
  expect(view.state.doc.toString()).toBe(expected);
  expect(view.state.selection.main.head).toBe(cursor);
});

test("runToolbarCommand handles movement ids", () => {
  const view = createView("ab\ncd", { anchor: 5 });
  expect(runToolbarCommand(view, "up")).toBe(true);
  expect(view.state.selection.main.head).toBe(2);
  expect(runToolbarCommand(view, "down")).toBe(true);
  expect(view.state.selection.main.head).toBe(5);
  expect(runToolbarCommand(view, "left")).toBe(true);
  expect(view.state.selection.main.head).toBe(4);
  expect(runToolbarCommand(view, "right")).toBe(true);
  expect(view.state.selection.main.head).toBe(5);
});

test("TOOLBAR_CONTROLS keeps primary controls first and covers every id", () => {
  const ids = TOOLBAR_CONTROLS.map((control) => control.id);
  expect(ids).toEqual([
    "indent",
    "paren",
    "closeParen",
    "bracket",
    "closeBracket",
    "colon",
    "underscore",
    "left",
    "right",
    "undo",
    "outdent",
    "brace",
    "closeBrace",
    "doubleQuote",
    "singleQuote",
    "equals",
    "equalsEquals",
    "arrow",
    "up",
    "down",
    "redo",
  ]);
  expect(TOOLBAR_CONTROLS.slice(0, 10).every((control) => control.primary)).toBe(true);
  expect(TOOLBAR_CONTROLS.slice(10).every((control) => !control.primary)).toBe(true);
  expect(new Set(ids).size).toBe(21);
  for (const control of TOOLBAR_CONTROLS) {
    expect(control.label.length).toBeGreaterThan(0);
    expect(control.ariaLabel.length).toBeGreaterThan(0);
  }
});
