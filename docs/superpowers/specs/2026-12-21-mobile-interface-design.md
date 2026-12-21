# Mobile-First Responsive UI and Mobile Coding Experience — Design

Date: 2026-12-21
Source requirement: `feature-mobile-interface.md`

## Intent

Make DSA Academy practical on Android Chrome, iOS/iPad Safari, Android tablets, and desktop
browsers — especially writing, editing, running, and debugging Python with a native virtual
keyboard. The application stays a local-only React SPA with the existing FastAPI runner.

## Goals

- Dedicated, nearly full-screen mobile editor mode reusing the existing CodeMirror 6 editor.
- Mobile coding accessory toolbar immediately above the virtual keyboard, operating on real
  CodeMirror state (indentation, paired characters, cursor movement, undo/redo).
- Python indentation: 4 spaces, auto-indent on Enter, selection indent/outdent, sensible paste.
- Keyboard-aware layout via Visual Viewport API; safe-area insets; rotation support.
- Single-column phone layouts with view switcher; distinct tablet layouts (landscape split-pane,
  portrait tabs/focused editor); desktop layout preserved.
- Mobile-friendly Run/Submit + results, touch-friendly trace/visualization controls with pan/zoom.
- PWA manifest/icons/standalone metadata without service workers or offline assumptions.
- Shared source of truth: editor contents, autosave, submission, execution, traces.

## Non-goals

- Native apps, replacement virtual keyboard, Monaco, new backend endpoints, service-worker
  caching, exposing the backend, auth, or changing hidden-test redaction/grading rules.

## Device model and breakpoints

`useDeviceLayout()` returns `"phone" | "tablet-portrait" | "tablet-landscape" | "desktop"`:

- phone: `(max-width: 767px)`
- tablet-portrait: `(min-width: 768px) and (max-width: 1023px)`
- tablet-landscape: `(pointer: coarse) and (orientation: landscape) and (min-width: 1024px)`
- desktop: everything else (including jsdom without `matchMedia`).

`useMediaQuery(query)` returns `false` when `window.matchMedia` is unavailable. CSS handles pure
presentation (bottom nav vs header).

## Architecture

### Shared editor (`components/CodeEditor.tsx`)

One mounted CodeMirror 6 instance per page, configured with compartments for font size, soft
wrap, line numbers, and theme. Add existing transitive packages as direct dependencies:
`@codemirror/commands`, `@codemirror/view`, `@codemirror/state`, `@codemirror/language`.

```ts
interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  title?: string;
  focused?: boolean;               // optional controlled focused mode
  onFocusedChange?: (focused: boolean) => void;
  onRun?: () => void;
  onSubmit?: () => void;
  pending?: boolean;
  results?: ReactNode;             // rendered in the focused-mode results sheet
}
```

- Inline mode: existing card; compact "Expand editor" button (hidden at desktop via CSS) and a
  settings button. Tapping the editor does not break native editing; explicit Expand opens
  focused mode. Focused mode repositions the **same DOM wrapper** as a fixed overlay (no remount)
  using Visual Viewport metrics, preserving value, cursor, selection, undo history.
- Focused layout: compact top bar (Done, title, settings, Run/Submit, Results toggle) → editor
  (`flex-1 min-h-0`) → results bottom sheet (auto-opens when results arrive) → accessory toolbar
  pinned at the bottom of the visual viewport, directly above the keyboard.
- Mobile CodeMirror config: `indentUnit.of("    ")`, tab size 4, `indentOnInput()`, `python()`,
  existing completion, `indentWithTab` keymap, content attributes
  `autocapitalize/autocorrect/autocomplete off, spellcheck false`, monospace font, line-height
  ≥1.5, optional line numbers/soft wrap, dark/light editor theme, font size 12–20.
- Settings persisted in `localStorage` under `dsa-academy:editor-settings`; defaults
  `{ fontSize: 14, softWrap: false, lineNumbers: true, theme: "dark" }`.

### Editor commands (`components/editor/editorCommands.ts`)

Pure functions over `EditorView` / transactions, unit-testable with a real jsdom `EditorView`:

- `insertPair(view, open, close)` — wraps non-empty selections, otherwise inserts `open+close` and
  places cursor between.
- `insertText(view, text)` — replaces selections/inserts text at cursor.
- `moveCursor(view, "left" | "right" | "up" | "down")` — collapses non-empty selections then moves.
- `runToolbarCommand(view, id)` — `indent`, `outdent`, `undo`, `redo`, paired/close symbols,
  operators (`: _ = == ->`), movement.
- `TOOLBAR_CONTROLS`: primary first (Tab, `(`, `)`, `[`, `]`, `:`, `_`, ←, →, Undo; then
  Shift+Tab, `{`, `}`, `"`, `'`, `=`, `==`, `->`, ↑, ↓, Redo) with labels and aria-labels.

`MobileCodeToolbar` renders horizontally scrollable 44px touch targets with
`onPointerDown`/`onMouseDown` `preventDefault` and `tabIndex={-1}` so editor focus and keyboard
are not lost; `onCommand(id)` runs the command against the live view.

### Viewport / keyboard

`useVisualViewport(active)` listens to `window.visualViewport` `resize`/`scroll` only while the
focused editor is open, returning `{ height, offsetTop, width, keyboardOpen }` with
`window.innerHeight` fallback. Focused overlay uses inline `position: fixed; top: offsetTop;
height: height`; safe-area padding via `env(safe-area-inset-*)`. Cursor visibility after resize is
handled with CodeMirror `scrollIntoView`/`requestMeasure`.

### Navigation and pages

- `AppShell`: phone gets compact top brand bar + fixed bottom tab bar (5 destinations, safe-area
  padding, 44px targets, below focused editor); `md+` keeps existing top nav.
- `ViewTabs`: accessible segmented tablist (`role="tablist"`, `aria-selected`, touch targets).
- Problem (compact): tabs `Problem` (statement + hints), `Code` (restore notice, editor, run
  controls), `Results`, `Mentor`. Panels stay mounted (`hidden`) so editor state persists; results
  are passed to the focused editor sheet while focused. Tablet landscape: 2-pane split
  (instructions/hints | editor/controls/results/mentor).
- Interview (compact): tabs `Problem`, `Code`, `Interviewer`, `Results`, preserving timer/chat/
  finish behavior; tablet-landscape/desktop keep existing 2-column grid. Editor receives
  `disabled={locked}`.
- Playground (compact): tabs `Learn` (brief, hints, coach), `Code` (editor, run/reset, results),
  `Visualize` (trace panel) when visualization exists, `Compare` when comparisons exist; wide
  layouts keep existing grid. Editor uses the same focused props.
- Quiz: touch-target polish only (no editor exists).

### Mobile results, trace, visualization

- `ResultsPanel` error/output regions scroll independently, long values wrap; hidden redaction
  unchanged. `RunControls` gets touch sizing.
- `TracePlayer`: touch-sized controls, wrapping layout, readable step/explanation.
- `ZoomableCanvas`: wraps SVG visualizers in `VisualizationCanvas` with pointer-drag pan, pinch
  zoom, wheel zoom, `touch-action: none`, zoom in/out and reset-view controls.

### PWA

`manifest.webmanifest` (name, short_name, start_url, standalone, theme/background `#0d1017`,
192/512 icons + maskable), generated PNG icons, Apple touch icon, `viewport-fit=cover`,
theme-color and Apple meta tags. No service worker, no offline cache, no backend exposure.

## Risks / browser notes

- iOS Safari and Android Chrome differ in Visual Viewport timing; read metrics on both `resize`
  and `scroll`, and rotation triggers `resize`. Real-device behavior needs the manual checklist.
- Toolbar buttons must never blur the editor; pointerdown prevention is tested in jsdom.
- Existing tests mock `CodeEditor`; jsdom default layout (no `matchMedia`) stays desktop.
- Touch targets use CSS media `(pointer: coarse)` utilities so desktop density is unchanged.

## Testing

Vitest + Testing Library + jsdom. Automated coverage: editor settings, commands (pairs, selection
wrap, indent/outdent, movement, undo/redo), toolbar focus preservation, focused mode open/close
with value/cursor preservation, Run/Submit from focused mode + results, view switching preserving
code, responsive layouts via mocked `matchMedia`, visualizer zoom/reset, viewport hook. Manual
checklist: `docs/mobile-test-checklist.md`.
