import type { KeyboardEvent } from "react";

export interface ViewTab<T extends string> {
  id: T;
  label: string;
}

interface ViewTabsProps<T extends string> {
  tabs: ReadonlyArray<ViewTab<T>>;
  active: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}

export function ViewTabs<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel,
}: ViewTabsProps<T>) {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== "ArrowRight" &&
      event.key !== "ArrowLeft" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const currentIndex = tabs.findIndex((tab) => tab.id === active);
    if (currentIndex < 0) {
      return;
    }
    event.preventDefault();
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else {
      nextIndex = tabs.length - 1;
    }
    const nextTab = tabs[nextIndex];
    if (!nextTab) {
      return;
    }
    onChange(nextTab.id);
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>(
      '[role="tab"]',
    );
    buttons[nextIndex]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className="flex gap-1 overflow-x-auto rounded-lg border border-white/10 bg-panel p-1 [touch-action:pan-x]"
    >
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            data-testid={`view-tab-${tab.id}`}
            onClick={() => onChange(tab.id)}
            className={`touch-target-y shrink-0 flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition ${
              selected
                ? "bg-gold text-ink"
                : "text-muted hover:text-parchment"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
