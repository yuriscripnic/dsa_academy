# Mobile Manual Test Checklist

Use with the app running locally (`make dev-backend` bound to 127.0.0.1 and `make dev-frontend`).
For real devices on the same trusted LAN, reach the Vite dev server through a reverse proxy that
is only exposed on that LAN; never expose the backend or weaken the local-only rule.

## Devices and browsers

- [ ] Android Chrome on a smartphone (portrait and landscape)
- [ ] iOS Safari on an iPhone (portrait and landscape)
- [ ] iPad Safari in portrait and landscape
- [ ] Android tablet in portrait and landscape
- [ ] Desktop browser with mouse and physical keyboard

## Core editor checks (run on each device)

1. [ ] Open a Problem page and switch to the Code view; open the focused editor.
2. [ ] Type a Python function, including a function body with `def`, arguments, and a `return`.
3. [ ] Insert parentheses and brackets using the accessory toolbar (collapsed cursor puts the
       cursor inside the pair; selection wraps the selected text).
4. [ ] Create nested blocks using Enter and indentation (4 spaces per level, auto-indent after `:`).
5. [ ] Outdent a line and a multi-line selection with Shift+Tab.
6. [ ] Select and replace code with the native keyboard and with a toolbar symbol.
7. [ ] Paste multi-line Python code and verify indentation remains sensible.
8. [ ] Open and use autocomplete (identifier + attribute after `.`); confirm the popup stays
       visible above the keyboard.
9. [ ] Run visible tests from the focused editor; confirm loading state and results panel/sheet.
10. [ ] Inspect an error/traceback and failing hidden-test output (hidden details remain redacted).
11. [ ] Return to editing from results without losing code, cursor, or selection.
12. [ ] Rotate the device while the editor is open and while the keyboard is open; toolbar stays
        above the keyboard and the active line remains visible; no unexpected page jumps.
13. [ ] Close and reopen the focused editor, and switch between workspace tabs/views; code,
        cursor, selection, and undo history are preserved.

## Device-specific checks

- [ ] iPhone Safari: toolbar taps do not dismiss the native keyboard; safe areas respected in
      portrait and landscape; address-bar collapse/expand does not obscure the toolbar.
- [ ] Android Chrome: back gesture/button does not lose code; keyboard toolbar remains attached to
      the visual viewport; rotation during keyboard open works.
- [ ] iPad portrait: tabbed workspace (Problem/Code/Results/Mentor; Learn/Code/Visualize/Compare)
      with focused editor; iPad landscape: split-pane instructions + editor, side-by-side editor +
      visualization; touch targets ≥44px.
- [ ] Android tablet portrait/landscape: same tablet layouts; touch interactions work alongside
      mouse/physical keyboard if attached.
- [ ] Desktop: existing 3-column Problem layout, 2-column Interview grid, Playground layout, mouse
      and physical keyboard shortcuts (Tab/Shift+Tab, indent/outdent) unchanged.

## Run, results, and Playground

- [ ] Results panel shows status text (not color alone), summary, scrollable error/details,
      and no horizontal overflow on a narrow phone.
- [ ] Interview: switch between Interviewer and Code views repeatedly; session, timer, chat, and
      draft code remain intact; locked/expired state disables Run/Submit.
- [ ] Playground: switch Learn / Code / Visualize / Compare without losing code or trace state;
      reset template still works; trace controls (Play/Pause/Previous/Next/Reset/Speed) are
      touch-friendly.
- [ ] Graph/tree visualization: drag to pan, pinch or buttons to zoom, reset view works; dragging
      on the graph does not scroll the page; node labels remain readable.

## PWA install guidance (manual)

- Android Chrome: open the app URL → menu → "Add to Home screen" / "Install app". The manifest
  provides name, standalone display, theme colors, and 192/512/maskable icons.
- iPhone/iPad Safari: Share → "Add to Home Screen". The Apple touch icon is provided.
- No service worker is registered: the app requires the local backend/frontend to be running and
  does not cache or execute code offline.
