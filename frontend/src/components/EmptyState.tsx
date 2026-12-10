export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/15 bg-panel/50 p-6 text-center">
      <p className="font-medium text-parchment">{title}</p>
      <p className="mt-1 text-sm text-muted">{body}</p>
    </div>
  );
}
