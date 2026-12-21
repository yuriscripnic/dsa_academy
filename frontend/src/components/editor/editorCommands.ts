import { EditorSelection } from "@codemirror/state";
import {
  cursorCharLeft,
  cursorCharRight,
  indentLess,
  indentMore,
  redo,
  undo,
} from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";

export type ToolbarCommandId =
  | "indent"
  | "outdent"
  | "paren"
  | "closeParen"
  | "bracket"
  | "closeBracket"
  | "brace"
  | "closeBrace"
  | "doubleQuote"
  | "singleQuote"
  | "colon"
  | "underscore"
  | "equals"
  | "equalsEquals"
  | "arrow"
  | "left"
  | "right"
  | "up"
  | "down"
  | "undo"
  | "redo";

export interface ToolbarControl {
  id: ToolbarCommandId;
  label: string;
  ariaLabel: string;
  primary: boolean;
}

export const TOOLBAR_CONTROLS: ReadonlyArray<ToolbarControl> = [
  { id: "indent", label: "Tab", ariaLabel: "Indent line or selection", primary: true },
  { id: "paren", label: "(", ariaLabel: "Insert parentheses pair", primary: true },
  { id: "closeParen", label: ")", ariaLabel: "Insert closing parenthesis", primary: true },
  { id: "bracket", label: "[", ariaLabel: "Insert brackets pair", primary: true },
  { id: "closeBracket", label: "]", ariaLabel: "Insert closing bracket", primary: true },
  { id: "colon", label: ":", ariaLabel: "Insert colon", primary: true },
  { id: "underscore", label: "_", ariaLabel: "Insert underscore", primary: true },
  { id: "left", label: "←", ariaLabel: "Move cursor left", primary: true },
  { id: "right", label: "→", ariaLabel: "Move cursor right", primary: true },
  { id: "undo", label: "Undo", ariaLabel: "Undo", primary: true },
  { id: "outdent", label: "⇧Tab", ariaLabel: "Outdent line or selection", primary: false },
  { id: "brace", label: "{", ariaLabel: "Insert braces pair", primary: false },
  { id: "closeBrace", label: "}", ariaLabel: "Insert closing brace", primary: false },
  { id: "doubleQuote", label: '"', ariaLabel: "Insert double quotes pair", primary: false },
  { id: "singleQuote", label: "'", ariaLabel: "Insert single quotes pair", primary: false },
  { id: "equals", label: "=", ariaLabel: "Insert equals", primary: false },
  { id: "equalsEquals", label: "==", ariaLabel: "Insert equality operator", primary: false },
  { id: "arrow", label: "->", ariaLabel: "Insert arrow", primary: false },
  { id: "up", label: "↑", ariaLabel: "Move cursor up", primary: false },
  { id: "down", label: "↓", ariaLabel: "Move cursor down", primary: false },
  { id: "redo", label: "Redo", ariaLabel: "Redo", primary: false },
];

export function insertPair(view: EditorView, open: string, close: string): boolean {
  const { state } = view;
  view.dispatch(
    state.changeByRange((range) => {
      if (range.empty) {
        return {
          changes: { from: range.from, insert: open + close },
          range: EditorSelection.cursor(range.from + open.length),
        };
      }
      const selected = state.sliceDoc(range.from, range.to);
      return {
        changes: { from: range.from, to: range.to, insert: open + selected + close },
        range: EditorSelection.range(
          range.from + open.length,
          range.from + open.length + selected.length,
        ),
      };
    }),
    { scrollIntoView: true, userEvent: "input" },
  );
  return true;
}

export function insertText(view: EditorView, text: string): boolean {
  view.dispatch(view.state.replaceSelection(text), {
    scrollIntoView: true,
    userEvent: "input",
  });
  return true;
}

export function moveCursor(
  view: EditorView,
  direction: "left" | "right" | "up" | "down",
): boolean {
  const { state } = view;
  const range = state.selection.main;

  if (direction === "left" || direction === "right") {
    if (!range.empty) {
      view.dispatch({
        selection: { anchor: direction === "left" ? range.from : range.to },
        scrollIntoView: true,
        userEvent: "select",
      });
      return true;
    }
    return direction === "left" ? cursorCharLeft(view) : cursorCharRight(view);
  }

  const head = range.head;
  const line = state.doc.lineAt(head);
  const targetNumber = line.number + (direction === "down" ? 1 : -1);
  if (targetNumber < 1 || targetNumber > state.doc.lines) {
    if (range.empty) return false;
    view.dispatch({
      selection: { anchor: head },
      scrollIntoView: true,
      userEvent: "select",
    });
    return true;
  }

  const targetLine = state.doc.line(targetNumber);
  const column = head - line.from;
  view.dispatch({
    selection: { anchor: targetLine.from + Math.min(column, targetLine.length) },
    scrollIntoView: true,
    userEvent: "select",
  });
  return true;
}

export function runToolbarCommand(view: EditorView, id: ToolbarCommandId): boolean {
  switch (id) {
    case "indent":
      return indentMore(view);
    case "outdent":
      return indentLess(view);
    case "undo":
      return undo(view);
    case "redo":
      return redo(view);
    case "paren":
      return insertPair(view, "(", ")");
    case "bracket":
      return insertPair(view, "[", "]");
    case "brace":
      return insertPair(view, "{", "}");
    case "doubleQuote":
      return insertPair(view, '"', '"');
    case "singleQuote":
      return insertPair(view, "'", "'");
    case "closeParen":
      return insertText(view, ")");
    case "closeBracket":
      return insertText(view, "]");
    case "closeBrace":
      return insertText(view, "}");
    case "colon":
      return insertText(view, ":");
    case "underscore":
      return insertText(view, "_");
    case "equals":
      return insertText(view, "=");
    case "equalsEquals":
      return insertText(view, "==");
    case "arrow":
      return insertText(view, "->");
    case "left":
    case "right":
    case "up":
    case "down":
      return moveCursor(view, id);
  }
}
