interface RunControlsProps {
  pending: boolean;
  onRun: () => void;
  onSubmit: () => void;
  disabled?: boolean;
}

export function RunControls({
  pending,
  onRun,
  onSubmit,
  disabled,
}: RunControlsProps) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        disabled={pending || disabled}
        onClick={onRun}
        className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:border-gold hover:text-gold disabled:opacity-40"
      >
        Run visible tests
      </button>
      <button
        type="button"
        disabled={pending || disabled}
        onClick={onSubmit}
        className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-ink disabled:opacity-40"
      >
        Submit
      </button>
      {pending ? <span className="text-sm text-muted">Running…</span> : null}
    </div>
  );
}
