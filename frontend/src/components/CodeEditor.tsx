import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { autocompletion } from "@codemirror/autocomplete";
import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { indentOnInput, indentUnit } from "@codemirror/language";
import { EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import CodeMirror, { type ReactCodeMirrorRef } from "@uiw/react-codemirror";

import { useDeviceLayout } from "../hooks/useDeviceLayout";
import { useEditorSettings } from "../hooks/useEditorSettings";
import { useVisualViewport } from "../hooks/useVisualViewport";
import { EditorSettingsMenu } from "./editor/EditorSettingsMenu";
import { MobileCodeToolbar } from "./editor/MobileCodeToolbar";
import { runToolbarCommand, type ToolbarCommandId } from "./editor/editorCommands";
import { pythonCompletions } from "./pythonCompletion";

export interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  title?: string;
  focused?: boolean;
  onFocusedChange?: (focused: boolean) => void;
  onRun?: () => void;
  onSubmit?: () => void;
  pending?: boolean;
  results?: ReactNode;
  resultsKey?: string | number | null;
}

const TOP_BAR_BUTTON_CLASS =
  "touch-target touch-target-y inline-flex shrink-0 items-center justify-center rounded-lg border border-white/15 bg-panel px-2 text-xs text-parchment active:bg-gold/20 disabled:opacity-40";

function preventBlur(event: { preventDefault: () => void }) {
  event.preventDefault();
}

export function CodeEditor({
  value,
  onChange,
  disabled = false,
  title,
  focused,
  onFocusedChange,
  onRun,
  onSubmit,
  pending = false,
  results,
  resultsKey,
}: CodeEditorProps) {
  const [settings, updateSettings] = useEditorSettings();
  const layout = useDeviceLayout();
  const [internalFocused, setInternalFocused] = useState(false);
  const isFocused = focused ?? internalFocused;
  const viewport = useVisualViewport(isFocused);

  const viewRef = useRef<ReactCodeMirrorRef>(null);

  const setFocused = useCallback(
    (next: boolean) => {
      if (isFocused === next) return;
      if (focused === undefined) {
        setInternalFocused(next);
      }
      onFocusedChange?.(next);
    },
    [focused, isFocused, onFocusedChange],
  );

  const [showResults, setShowResults] = useState(resultsKey != null);

  useEffect(() => {
    setShowResults(resultsKey != null);
  }, [resultsKey]);

  const extensions = useMemo<Extension[]>(
    () => [
      python(),
      autocompletion({ override: [pythonCompletions] }),
      indentUnit.of("    "),
      EditorState.tabSize.of(4),
      indentOnInput(),
      keymap.of([indentWithTab]),
      EditorView.contentAttributes.of({
        autocapitalize: "off",
        autocorrect: "off",
        spellcheck: "false",
        autocomplete: "off",
        "aria-label": "Python code editor",
      }),
      settings.softWrap ? EditorView.lineWrapping : [],
      settings.lineNumbers ? lineNumbers() : [],
      EditorView.theme({
        "&": { fontSize: `${settings.fontSize}px` },
        ".cm-content": {
          fontFamily: "var(--font-mono)",
          lineHeight: "1.6",
        },
        ".cm-scroller": { fontFamily: "var(--font-mono)" },
        ".cm-gutters": {
          fontFamily: "var(--font-mono)",
          fontSize: `${Math.max(11, settings.fontSize - 2)}px`,
        },
      }),
    ],
    [settings.fontSize, settings.softWrap, settings.lineNumbers],
  );

  useEffect(() => {
    if (!isFocused) return;
    const view = viewRef.current?.view;
    if (!view) return;
    view.focus();
    view.requestMeasure();
  }, [isFocused]);

  useEffect(() => {
    const view = viewRef.current?.view;
    if (!view) return;
    view.requestMeasure();
    if (isFocused && viewport.keyboardOpen) {
      view.dispatch({
        effects: EditorView.scrollIntoView(view.state.selection.main.head),
      });
    }
  }, [viewport.height, viewport.offsetTop, viewport.keyboardOpen, isFocused]);

  const handleCommand = useCallback(
    (id: ToolbarCommandId) => {
      if (disabled) return;
      const view = viewRef.current?.view;
      if (view) {
        runToolbarCommand(view, id);
      }
    },
    [disabled],
  );

  const handleFocusCapture = useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      if (isFocused || disabled || layout === "desktop") return;
      const target = event.target;
      if (!(target instanceof Element) || !target.closest(".cm-editor")) return;
      setFocused(true);
    },
    [disabled, isFocused, layout, setFocused],
  );

  const inlineHeader =
    layout !== "desktop" ? (
      <div className="flex items-center gap-2 border-b border-white/10 bg-panel px-2 py-1.5">
        {title ? (
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-muted">
            {title}
          </span>
        ) : (
          <span className="flex-1" />
        )}
        <EditorSettingsMenu settings={settings} onChange={updateSettings} />
        <button
          type="button"
          onClick={() => setFocused(true)}
          className={TOP_BAR_BUTTON_CLASS}
        >
          Expand editor
        </button>
      </div>
    ) : null;

  const toolbar =
    isFocused || layout !== "desktop" ? (
      <div
        className="shrink-0 border-t border-white/10 bg-panel"
        style={
          isFocused
            ? {
                paddingBottom: viewport.keyboardOpen
                  ? 0
                  : "env(safe-area-inset-bottom)",
              }
            : undefined
        }
      >
        <MobileCodeToolbar onCommand={handleCommand} disabled={disabled} />
      </div>
    ) : null;

  const focusedTopBar = (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-white/10 bg-panel px-2 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <button
        type="button"
        aria-label="Done"
        onClick={() => setFocused(false)}
        className={TOP_BAR_BUTTON_CLASS}
      >
        Done
      </button>
      <span className="min-w-0 flex-1 basis-16 truncate text-sm font-medium text-parchment">
        {title ?? "Code"}
      </span>
      {pending ? (
        <span role="status" className="text-xs text-muted">
          Running…
        </span>
      ) : null}
      {results != null ? (
        <button
          type="button"
          data-testid="focused-results-toggle"
          aria-label={showResults ? "Hide results" : "Show results"}
          aria-expanded={showResults}
          onPointerDown={preventBlur}
          onMouseDown={preventBlur}
          onClick={() => setShowResults((current) => !current)}
          className={TOP_BAR_BUTTON_CLASS}
        >
          Results
        </button>
      ) : null}
      <EditorSettingsMenu settings={settings} onChange={updateSettings} />
      {onRun ? (
        <button
          type="button"
          disabled={pending || disabled}
          onPointerDown={preventBlur}
          onMouseDown={preventBlur}
          onClick={onRun}
          className={TOP_BAR_BUTTON_CLASS}
        >
          Run visible tests
        </button>
      ) : null}
      {onSubmit ? (
        <button
          type="button"
          disabled={pending || disabled}
          onPointerDown={preventBlur}
          onMouseDown={preventBlur}
          onClick={onSubmit}
          className={TOP_BAR_BUTTON_CLASS}
        >
          Submit
        </button>
      ) : null}
    </div>
  );

  return (
    <div
      data-testid="code-editor"
      className={
        isFocused
          ? "fixed inset-x-0 z-50 flex flex-col bg-ink"
          : "overflow-hidden rounded-xl border border-white/10"
      }
      style={
        isFocused
          ? {
              top: viewport.offsetTop,
              height: viewport.height,
              width: viewport.width,
            }
          : undefined
      }
      onFocusCapture={handleFocusCapture}
    >
      {isFocused ? focusedTopBar : inlineHeader}
      <div className={isFocused ? "flex-1 min-h-0 overflow-hidden" : undefined}>
        <CodeMirror
          value={value}
          onChange={onChange}
          height={isFocused ? "100%" : "360px"}
          theme={settings.theme}
          editable={!disabled}
          indentWithTab
          basicSetup={{
            autocompletion: false,
            lineNumbers: false,
            foldGutter: false,
          }}
          extensions={extensions}
          onCreateEditor={(view) => {
            viewRef.current = { view };
          }}
        />
      </div>
      {isFocused && results != null && showResults ? (
        <div
          data-testid="focused-results-sheet"
          className="max-h-[45%] shrink-0 overflow-y-auto border-t border-white/10 bg-ink p-2 sm:p-3"
        >
          {results}
        </div>
      ) : null}
      {toolbar}
    </div>
  );
}
