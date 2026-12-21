import { useEffect, useState, type ReactNode } from "react";

import type { TraceEvent } from "../../api/types";

type Speed = "0.5" | "1" | "2";
type Clock = {
  events: TraceEvent[];
  index: number;
  playing: boolean;
  speed: Speed;
};

const DELAY_MS: Record<Speed, number> = { "0.5": 1600, "1": 800, "2": 400 };
const EMPTY_MESSAGE =
  "No trace events were recorded. Call emit_event(...) in your implementation to record steps.";
const BUTTON =
  "touch-target touch-target-y rounded-lg border border-white/15 px-3 py-1.5 text-sm hover:border-gold hover:text-gold";

export function TracePlayer({
  events,
  truncated,
  eventLimit,
  renderAt,
}: {
  events: TraceEvent[];
  truncated: boolean;
  eventLimit: number;
  renderAt: (event: TraceEvent | null) => ReactNode;
}) {
  const [clock, setClock] = useState<Clock>(() => ({
    events,
    index: 0,
    playing: false,
    speed: "1",
  }));
  const synced = clock.events === events;
  const index = synced ? clock.index : 0;
  const rawPlaying = synced ? clock.playing : false;
  const speed = clock.speed;
  const hasEvents = events.length > 0;
  const atEnd = !hasEvents || index >= events.length - 1;
  const playing = rawPlaying && !atEnd;
  const currentEvent = events[index] ?? null;

  const updateClock = (
    patch: Partial<Pick<Clock, "index" | "playing" | "speed">>,
  ) => {
    setClock((prev) => {
      const base: Clock =
        prev.events === events
          ? prev
          : { events, index: 0, playing: false, speed: prev.speed };
      return { ...base, ...patch };
    });
  };

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setClock((prev) => {
        const baseIndex = prev.events === events ? prev.index : 0;
        return {
          ...prev,
          events,
          index: Math.min(baseIndex + 1, events.length - 1),
        };
      });
    }, DELAY_MS[speed]);
    return () => window.clearInterval(timer);
  }, [playing, speed, events, events.length]);

  const goTo = (next: number) => {
    updateClock({
      index: Math.max(0, Math.min(next, events.length - 1)),
      playing: false,
    });
  };

  const togglePlay = () => {
    if (!hasEvents) return;
    if (playing) {
      updateClock({ playing: false });
      return;
    }
    updateClock(atEnd ? { index: 0, playing: true } : { playing: true });
  };

  return (
    <div
      data-testid="trace-player"
      className="space-y-3 rounded-xl border border-white/10 bg-panel p-4"
    >
      {renderAt(currentEvent)}
      {!hasEvents ? (
        <p className="text-sm text-muted">{EMPTY_MESSAGE}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              className={BUTTON}
            >
              Previous
            </button>
            <button type="button" onClick={togglePlay} className={BUTTON}>
              {playing ? "Pause" : "Play"}
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              className={BUTTON}
            >
              Next
            </button>
            <button type="button" onClick={() => goTo(0)} className={BUTTON}>
              Reset
            </button>
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(event) =>
                updateClock({ speed: event.target.value as Speed })
              }
              className="touch-target-y rounded-lg border border-white/15 bg-ink px-2 py-1.5 text-sm"
            >
              <option value="0.5">0.5x</option>
              <option value="1">1x</option>
              <option value="2">2x</option>
            </select>
            <span className="ml-auto text-xs text-muted">
              {`Step ${index + 1} / ${events.length}`}
            </span>
          </div>
          {currentEvent ? (
            <div className="space-y-1">
              <p className="text-sm font-medium text-gold">
                {currentEvent.type}
              </p>
              <p className="break-words text-sm text-parchment">
                {currentEvent.explanation}
              </p>
            </div>
          ) : null}
          <details className="rounded-lg border border-white/10 bg-ink p-3">
            <summary className="cursor-pointer text-xs text-muted">
              State snapshot
            </summary>
            <pre
              data-testid="trace-state"
              className="mt-2 overflow-x-auto text-xs text-parchment"
            >
              {JSON.stringify(currentEvent?.state ?? {}, null, 2)}
            </pre>
          </details>
          <ol className="flex flex-wrap gap-1.5">
            {events.map((event, stepIndex) => {
              const active = stepIndex === index;
              return (
                <li key={`${event.step}-${stepIndex}`}>
                  <button
                    type="button"
                    data-testid={`timeline-step-${stepIndex + 1}`}
                    aria-label={`Step ${stepIndex + 1}`}
                    aria-current={active ? "step" : undefined}
                    title={event.type}
                    onClick={() => goTo(stepIndex)}
                    className={`touch-target touch-target-y min-w-8 rounded-md border px-2 py-1 text-xs ${
                      active
                        ? "border-gold bg-gold/15 text-gold"
                        : "border-white/10 text-muted hover:border-white/30 hover:text-parchment"
                    }`}
                  >
                    {stepIndex + 1}
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {truncated ? (
        <p data-testid="trace-truncated" className="text-xs text-muted">
          {`Trace truncated at ${eventLimit} events.`}
        </p>
      ) : null}
    </div>
  );
}
