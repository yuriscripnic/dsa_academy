import { TOOLBAR_CONTROLS, type ToolbarCommandId } from "./editorCommands";

interface MobileCodeToolbarProps {
  onCommand: (id: ToolbarCommandId) => void;
  disabled?: boolean;
}

const PRIMARY_COUNT = TOOLBAR_CONTROLS.filter((control) => control.primary).length;

export function MobileCodeToolbar({ onCommand, disabled }: MobileCodeToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Code editing toolbar"
      data-testid="mobile-code-toolbar"
      className="flex items-center gap-1 overflow-x-auto px-2 py-1.5 [touch-action:pan-x]"
    >
      {TOOLBAR_CONTROLS.map((control, index) => (
        <span key={control.id} className="contents">
          {index === PRIMARY_COUNT ? (
            <span
              aria-hidden="true"
              className="mx-0.5 h-6 w-px shrink-0 bg-white/15"
            />
          ) : null}
          <button
            type="button"
            data-testid={`toolbar-${control.id}`}
            aria-label={control.ariaLabel}
            title={control.ariaLabel}
            tabIndex={-1}
            disabled={disabled}
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onCommand(control.id)}
            className="touch-target touch-target-y inline-flex shrink-0 items-center justify-center rounded-lg border border-white/15 bg-panel px-2 text-sm text-parchment active:bg-gold/20 disabled:opacity-40"
          >
            {control.label}
          </button>
        </span>
      ))}
    </div>
  );
}
