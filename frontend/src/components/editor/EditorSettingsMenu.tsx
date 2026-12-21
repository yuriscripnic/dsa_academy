import { useEffect, useState } from "react";
import { Settings } from "lucide-react";

import type { EditorSettings } from "../../lib/editorSettings";

interface EditorSettingsMenuProps {
  settings: EditorSettings;
  onChange: (patch: Partial<EditorSettings>) => void;
}

const MIN_FONT_SIZE = 12;
const MAX_FONT_SIZE = 20;

export function EditorSettingsMenu({ settings, onChange }: EditorSettingsMenuProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Editor settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerDown={(event) => event.preventDefault()}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen((current) => !current)}
        className="touch-target touch-target-y inline-flex items-center justify-center rounded-lg border border-white/15 bg-panel px-2 text-parchment active:bg-gold/20"
      >
        <Settings size={16} aria-hidden="true" />
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Editor settings"
          data-testid="editor-settings-menu"
          className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-white/15 bg-panel p-3 text-sm text-parchment shadow-xl"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Font size</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Decrease font size"
                disabled={settings.fontSize <= MIN_FONT_SIZE}
                onClick={() =>
                  onChange({
                    fontSize: Math.max(MIN_FONT_SIZE, settings.fontSize - 1),
                  })
                }
                className="touch-target touch-target-y inline-flex items-center justify-center rounded-lg border border-white/15 bg-ink px-2 text-parchment active:bg-gold/20 disabled:opacity-40"
              >
                −
              </button>
              <span className="min-w-10 text-center tabular-nums">
                {settings.fontSize}px
              </span>
              <button
                type="button"
                aria-label="Increase font size"
                disabled={settings.fontSize >= MAX_FONT_SIZE}
                onClick={() =>
                  onChange({
                    fontSize: Math.min(MAX_FONT_SIZE, settings.fontSize + 1),
                  })
                }
                className="touch-target touch-target-y inline-flex items-center justify-center rounded-lg border border-white/15 bg-ink px-2 text-parchment active:bg-gold/20 disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-1">
            <button
              type="button"
              aria-pressed={settings.softWrap}
              onClick={() => onChange({ softWrap: !settings.softWrap })}
              className="touch-target touch-target-y flex items-center justify-between rounded-lg border border-white/15 bg-ink px-2 text-left text-parchment aria-pressed:border-gold/60 aria-pressed:bg-gold/20"
            >
              <span>Soft wrap</span>
              <span className="text-muted">{settings.softWrap ? "On" : "Off"}</span>
            </button>
            <button
              type="button"
              aria-pressed={settings.lineNumbers}
              onClick={() => onChange({ lineNumbers: !settings.lineNumbers })}
              className="touch-target touch-target-y flex items-center justify-between rounded-lg border border-white/15 bg-ink px-2 text-left text-parchment aria-pressed:border-gold/60 aria-pressed:bg-gold/20"
            >
              <span>Line numbers</span>
              <span className="text-muted">{settings.lineNumbers ? "On" : "Off"}</span>
            </button>
          </div>

          <label className="mt-3 flex items-center justify-between gap-2">
            <span className="text-muted">Editor theme</span>
            <select
              aria-label="Editor theme"
              value={settings.theme}
              onChange={(event) =>
                onChange({ theme: event.target.value as EditorSettings["theme"] })
              }
              className="touch-target touch-target-y rounded-lg border border-white/15 bg-ink px-2 text-parchment"
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </label>
        </div>
      ) : null}
    </div>
  );
}
