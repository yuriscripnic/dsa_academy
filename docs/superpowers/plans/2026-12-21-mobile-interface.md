# Mobile-First Interface Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the mobile-first responsive UI, focused CodeMirror editor mode, coding accessory toolbar, keyboard-aware layout, tablet layouts, touch-friendly Playground visualization, and PWA metadata from `feature-mobile-interface.md`.

**Architecture:** Extend the existing React SPA and shared `CodeEditor` without changing backend or grader contracts. Add pure modules (`editorSettings`, `editorCommands`, viewport/device hooks), expose focused mode inside the shared editor as a fixed overlay on the same mounted DOM, and add compact tabbed layouts for Problem/Interview/Playground while preserving desktop markup at `desktop` layout.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4, CodeMirror 6 (`@uiw/react-codemirror` 4.25.14), TanStack Query, Vitest + Testing Library + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-21-mobile-interface-design.md` (requirements source: `feature-mobile-interface.md`)

## Global Constraints

- Keep CodeMirror 6; no new editor or runtime libraries beyond declaring existing CodeMirror packages (`@codemirror/commands`, `@codemirror/view`, `@codemirror/state`, `@codemirror/language`) as direct deps.
- No backend changes, no new endpoints, no weakening of hidden-test redaction or grading.
- Preserve existing desktop DOM/behavior and all existing tests; jsdom default layout is `desktop`.
- No service-worker caching/offline assumptions.
- Frontend commands run from `frontend/`: `npm run test -- <file>`, `npm run lint`, `npm run typecheck`.
- Never commit `CLAUDE-algorithm-playground.md`, `algorithm-playground.md.old`, `feature-mobile-interface.md`.

## Review Focus

- Toolbar taps on real touch keyboards must not blur CodeMirror or dismiss the keyboard; pointerdown prevention on every accessory button.
- Non-empty selections: paired chars wrap selection; cursor controls collapse selection predictably; indent/outdent handles multi-line selections.
- Tab switches and focus open/close never lose code, cursor, selection, or undo history (same editor instance; panels stay mounted).
- Visual Viewport resize/rotation while focused keeps toolbar above keyboard and active line visible without remount.
- Hidden Playground test details absent from mobile/focused results (reuse `ResultsPanel`, no new client logic).

---

### Task 1: Foundation — settings, device/viewport hooks, global CSS

**Files:** Create `frontend/src/lib/editorSettings.ts(+test)`, `frontend/src/hooks/{useEditorSettings,useMediaQuery,useDeviceLayout,useVisualViewport}.ts`, `frontend/src/hooks/responsive.test.tsx`; modify `frontend/src/index.css`, `frontend/index.html`, `frontend/package.json`.

**Interfaces:**
- `EditorSettings { fontSize: number; softWrap: boolean; lineNumbers: boolean; theme: "dark" | "light" }`
- `DEFAULT_EDITOR_SETTINGS`, `EDITOR_SETTINGS_KEY = "dsa-academy:editor-settings"`, `normalizeEditorSettings(raw: unknown): EditorSettings`, `loadEditorSettings(storage?): EditorSettings`, `saveEditorSettings(settings, storage?): void`
- `useEditorSettings(): [EditorSettings, (patch: Partial<EditorSettings>) => void]`
- `useMediaQuery(query: string): boolean` (false without matchMedia)
- `type DeviceLayout = "phone" | "tablet-portrait" | "tablet-landscape" | "desktop"`; `useDeviceLayout(): DeviceLayout`
- `VisualViewportMetrics { height: number; offsetTop: number; width: number; keyboardOpen: boolean }`; `useVisualViewport(active: boolean): VisualViewportMetrics`

- [ ] Tests: settings normalization/clamping 12–20/corrupt JSON/defaults; hooks with mocked matchMedia & visualViewport (resize/scroll/cleanup, keyboardOpen heuristic).
- [ ] Implement; coarse-pointer touch-target/focus-visible/reduced-motion CSS utilities, safe-area helpers; `viewport-fit=cover` meta; direct CodeMirror deps.
- [ ] Run `npm run test -- src/lib/editorSettings.test.ts src/hooks/responsive.test.tsx`; typecheck.

### Task 2: Editor commands, toolbar, settings menu

**Files:** Create `frontend/src/components/editor/{editorCommands.ts,editorCommands.test.ts,MobileCodeToolbar.tsx,MobileCodeToolbar.test.tsx,EditorSettingsMenu.tsx}`.

**Interfaces:**
- `ToolbarCommandId` = `indent | outdent | paren | closeParen | bracket | closeBracket | brace | closeBrace | doubleQuote | singleQuote | colon | underscore | equals | equalsEquals | arrow | left | right | up | down | undo | redo`
- `TOOLBAR_CONTROLS: ReadonlyArray<{ id: ToolbarCommandId; label: string; ariaLabel: string; primary: boolean }>` primary first: indent, paren, closeParen, bracket, closeBracket, colon, underscore, left, right, undo; then outdent, brace, closeBrace, doubleQuote, singleQuote, equals, equalsEquals, arrow, up, down, redo.
- `insertPair(view, open, close): boolean`, `insertText(view, text): boolean`, `moveCursor(view, direction): boolean`, `runToolbarCommand(view, id): boolean`
- `MobileCodeToolbar({ onCommand, disabled })`, `EditorSettingsMenu({ settings, onChange })`

- [ ] Tests with real jsdom `EditorView`: pair insertion collapsed + selection wrap; close/operator replacement; indent/outdent single + multi-line; movement collapsed/selection; undo/redo; toolbar pointerdown prevented; accessible names.
- [ ] Implement; run tests + lint.

### Task 3: Shared `CodeEditor` focused mobile mode

**Files:** Modify `frontend/src/components/CodeEditor.tsx`; create `CodeEditor.test.tsx`.

**Interfaces:** `CodeEditorProps` from design doc; consumes Tasks 1–2.

- [ ] Tests: settings reconfigure without doc loss; toolbar edits live doc; focus open/close preserves value + selection + undo; focused Run/Submit callbacks; results prop auto-shown in sheet; visualViewport resize updates overlay; disabled blocks editing.
- [ ] Implement compartments, focus overlay on same wrapper, results sheet, top bar, `Expand editor` (`lg:hidden`), pointerdown prevention.
- [ ] Run `npm run test -- src/components/CodeEditor.test.tsx`; typecheck.

### Task 4: App shell nav, ViewTabs, touch polish, PWA

**Files:** Modify `frontend/src/components/AppShell.tsx`, `RunControls.tsx`, `ResultsPanel.tsx`, `HintLadder.tsx`, `TutorPanel.tsx`, `playground/PlaygroundTutorPanel.tsx`, `playground/StageBrief.tsx`, `frontend/index.html`; create `ViewTabs.tsx(+test)`, `AppShell.test.tsx`, `frontend/public/manifest.webmanifest`, `frontend/public/icons/*.png` (192/512/maskable-512/apple-touch-180).

**Interfaces:** `ViewTabs<T extends string>({ tabs: { id: T; label: string }[]; active: T; onChange: (id: T) => void; ariaLabel: string })`

- [ ] Phone bottom nav fixed + safe-area (z-40, `md:hidden`); desktop header preserved; main bottom padding.
- [ ] Touch sizing + scrollable errors/wrapping; no duplicate testids; PWA manifest/icons/meta, no service worker.
- [ ] Tests: AppShell links, ViewTabs, existing Results/Hint tests pass.

### Task 5: Problem page responsive layout

**Files:** Modify `frontend/src/pages/Problem.tsx`; create `Problem.mobile.test.tsx`.

- [ ] Compact tabs `Problem | Code | Results | Mentor` with mounted panels; Code tab editor focused props + results node; Results tab; no duplicate results while focused.
- [ ] Tablet landscape 2-pane split; desktop exact 3-column `WorkspaceLayout`.
- [ ] Tests: tab switches preserve code, focused Run/Submit results, desktop regression.

### Task 6: Interview workspace + Quiz polish

**Files:** Modify `InterviewWorkspace.tsx`, `pages/Quiz.tsx`; create `Interview.mobile.test.tsx`.

- [ ] Compact tabs `Problem | Code | Interviewer | Results` preserving timer/chat/finish/locked; wide keeps existing grid/testids; focused editor props.
- [ ] Quiz touch sizing/wrapping only.
- [ ] Tests: mobile tab code/chat preservation, focused run; existing tests pass.

### Task 7: Playground workspace, trace player, visualizer pan/zoom

**Files:** Modify `PlaygroundWorkspace.tsx`, `TracePlayer.tsx`, `TracePanel.tsx`, `VisualizationCanvas.tsx`; create `ZoomableCanvas.tsx(+test)`, `PlaygroundWorkspace.mobile.test.tsx`.

- [ ] Compact tabs `Learn | Code [| Visualize] [| Compare]` with mounted panels; editor focused props + results; reset template preserved.
- [ ] Wide layouts preserve desktop structure; TracePlayer touch sizing/wrapping; TracePanel responsive.
- [ ] `ZoomableCanvas`: pointer pan, pinch/wheel zoom, zoom buttons, Reset view, `touch-action: none`; wrap visualizers in `VisualizationCanvas` without breaking existing tests.
- [ ] Tests: tab code preservation, focused run, zoom/reset, existing Playground tests pass.

### Task 8: Docs, validation, commit/push

**Files:** Create `docs/mobile-test-checklist.md`; modify `CLAUDE.md`.

- [ ] Manual device checklist (Android Chrome, iOS Safari, iPad portrait/landscape, Android tablet, desktop; 13 required steps; PWA install guidance).
- [ ] `make check` from repo root; `npm run build` in frontend; fix failures.
- [ ] Update CLAUDE.md; commit + push `feat/mobile-interface`.
