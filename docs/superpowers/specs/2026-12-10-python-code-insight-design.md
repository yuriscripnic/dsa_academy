# Python Code Insight — Design

**Date:** 2026-12-10
**Status:** Implemented 2026-12-10
**Scope:** Small change (frontend only)

## Intent

The problem editor uses CodeMirror 6 with `@codemirror/lang-python`. Its
completion is syntax-tree scope completion plus a static built-in list. It
misses names from constructs the package does not gather (`with ... as x`,
`except ... as e`, walrus targets, some comprehension variables) and knows
nothing after a dot. The learner sees missing variable names while typing.

This change adds a document-wide identifier source and a small, heuristic
attribute completer for common built-in types. It does not add a language
server.

## Goals

- Suggest identifiers that appear anywhere in the current buffer, not only in
  scopes the Python package gathers.
- Suggest common methods after a dot when the receiver's type can be inferred
  confidently from a literal, a simple assignment, or a type annotation.
- Keep one deduplicated completion list: scope names, built-ins/snippets,
  document words, and attributes.
- Keep everything client-side; no backend, no new process, no semantic model.

## Non-goals

- LSP/Jedi/Pyright integration, hover, signature help, diagnostics, or
  type-checking.
- Cross-file analysis or imports beyond names written in the buffer.
- Correct attribute completion for arbitrary expressions; unknown receivers
  get no attribute suggestions.
- Changes to the problem runner, content, or backend.

## Approaches Considered

- **Document-word source only.** Fixes missing variable names; no dot support.
- **Small enhancement (chosen).** Document-word source plus heuristic
  attribute completion for `str`, `list`, `dict`, `set`, and `tuple`.
- **Language server.** Real semantic insight, but a new backend process,
  protocol client, and much larger surface. Deferred.

## Design

### New module

`frontend/src/components/pythonCompletion.ts` exports:

- `pythonCompletions: CompletionSource` — the single source passed to
  CodeMirror.
- `inferReceiverType(doc: string, dotPos: number): ReceiverType | null` —
  pure helper used by tests.
- `attributesFor(type: ReceiverType): Completion[]` — static method tables.
- `ReceiverType = "str" | "list" | "dict" | "set" | "tuple"`.

### Completion behavior

When the cursor is inside a string or comment, return `null`.

1. **After a dot** (only whitespace between the dot and the partial word):
   infer the receiver type from the text before the dot and return that type's
   methods, filtered by the partial word. Unknown receiver → `null`.
2. **While typing a word**: merge, in order of preference:
   - `localCompletionSource(context)` (scope names, richest types),
   - `globalCompletion(context)` (built-ins and snippets),
   - `completeAnyWord(context)` from `@codemirror/autocomplete` (document
     words, cached by CodeMirror).
   Deduplicate by label, keeping the first (local wins), and cap the merged
   list at 200 options.
3. **Explicit request (Ctrl+Space) with no prefix**: same merge, so scope
   names and document words are browsable.
4. **Otherwise**: `null`.

`from` is the start of the partial identifier (or the cursor when there is
none). `validFor` is `/^[A-Za-z_][A-Za-z0-9_]*$/` so further typing filters
the open list.

### Receiver type inference

Applied to the text before the dot, trimmed:

- String literal (including `r`, `b`, `f`, `u` prefixes) → `str`.
- List literal `[...]` → `list`; tuple literal `(...)` → `tuple`;
  brace literal `{...}` → `dict` when it contains a top-level `:`, else `set`.
- Call form `list(`, `dict(`, `set(`, `str(`, `tuple(` → that type.
- A bare name: use the latest matching annotation (`name: list[int]`) before
  the dot; otherwise the latest simple assignment `name = <rhs>` and infer
  from the right-hand side using the rules above.
- Anything else → `null`.

Nested brackets and chained expressions are not parsed; when the heuristic is
unsure it returns `null`, which yields no attribute list rather than a wrong
one.

### Attribute tables

Static, common methods only:

- `str`: `upper`, `lower`, `strip`, `split`, `join`, `startswith`,
  `endswith`, `replace`, `find`, `count`, `format`, `encode`, `isdigit`,
  `isalpha`.
- `list`: `append`, `extend`, `insert`, `pop`, `remove`, `index`, `count`,
  `sort`, `reverse`, `copy`, `clear`.
- `dict`: `get`, `keys`, `values`, `items`, `pop`, `setdefault`, `update`,
  `copy`, `clear`.
- `set`: `add`, `discard`, `remove`, `union`, `intersection`, `difference`,
  `issubset`, `issuperset`, `copy`, `clear`.
- `tuple`: `count`, `index`.

Each option carries `type: "method"` and `detail` naming the receiver type.

### Editor integration

In `CodeEditor.tsx`:

```tsx
<CodeMirror
  value={value}
  height="360px"
  theme="dark"
  basicSetup={{ autocompletion: false }}
  extensions={[
    python(),
    autocompletion({ override: [pythonCompletions] }),
  ]}
  onChange={onChange}
/>
```

`basicSetup` keeps the completion keymap; only its default source list is
disabled so the combined source is the only one. `@codemirror/autocomplete`
becomes a direct dependency (already installed transitively).

CodeMirror's `activateOnTyping` fires on the `.` input, so the attribute list
opens without a custom trigger. Ctrl+Space still works.

## Tests

`frontend/src/components/pythonCompletion.test.ts` (Vitest), using
`EditorState`, `python()`, and `CompletionContext`:

- a name from a `with ... as handle` block is suggested (the package's local
  source misses it, the document source finds it);
- a name in an `except ... as err` block is suggested;
- list-typed annotation `items: list[int]` followed by `items.` suggests
  `append` and does not suggest `get`;
- a string literal followed by `.` suggests `upper`;
- a dict literal `{"a": 1}.` suggests `get`;
- a set literal `{1, 2}.` suggests `add`;
- an unassigned bare name followed by `.` returns no attributes;
- labels are unique in the merged result;
- no completions inside a string.

## Verification

`cd frontend && npm run lint && npm run typecheck && npm run test && npm run build`,
then manual check in the problem editor: type a document-only variable name,
and type `items.` after an annotated list.

## Risks and Decisions

- **Heuristic inference.** It can be wrong for complex receivers; returning
  `null` when unsure avoids suggesting the wrong methods.
- **Document words include prose.** Words inside strings may appear in the
  list; the built-in `completeAnyWord` source does this and the cursor-in-string
  guard prevents completion there.
- **Static method list.** Not exhaustive and has no signatures; it is a
  discoverability aid, not semantic analysis.
- **Direct dependency.** Add `@codemirror/autocomplete` to `package.json` at
  the installed version instead of importing a transitive package.
- **Commits.** None until the user asks.


