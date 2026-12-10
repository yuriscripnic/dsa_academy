import type { ReactNode } from "react";

interface WorkspaceLayoutProps {
  left: ReactNode;
  center: ReactNode;
  right: ReactNode;
}

export function WorkspaceLayout({ left, center, right }: WorkspaceLayoutProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)_minmax(0,20rem)]">
      <div className="space-y-4">{left}</div>
      <div className="space-y-4">{center}</div>
      <div className="space-y-4">{right}</div>
    </div>
  );
}
