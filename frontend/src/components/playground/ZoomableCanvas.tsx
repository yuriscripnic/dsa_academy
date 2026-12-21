import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

export const MIN_SCALE = 0.6;
export const MAX_SCALE = 3;
const STEP = 1.2;
const WHEEL_FACTOR = 1.1;

type Point = { x: number; y: number };
type Transform = { scale: number; tx: number; ty: number };

function clampScale(value: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
}

function pointOf(event: { clientX?: number; clientY?: number }): Point {
  return {
    x: Number.isFinite(event.clientX) ? (event.clientX as number) : 0,
    y: Number.isFinite(event.clientY) ? (event.clientY as number) : 0,
  };
}

function idOf(event: { pointerId?: number }): number {
  return typeof event.pointerId === "number" ? event.pointerId : 0;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function ZoomableCanvas({
  children,
  label,
}: {
  children: ReactNode;
  label?: string;
}) {
  const [view, setView] = useState<Transform>({ scale: 1, tx: 0, ty: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef<Map<number, Point>>(new Map());

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? WHEEL_FACTOR : 1 / WHEEL_FACTOR;
      setView((prev) => ({
        ...prev,
        scale: clampScale(prev.scale * factor),
      }));
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const id = idOf(event);
    pointersRef.current.set(id, pointOf(event));
    try {
      event.currentTarget.setPointerCapture?.(id);
    } catch {
      // jsdom and older browsers may not support pointer capture.
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const id = idOf(event);
    const previous = pointersRef.current.get(id);
    if (!previous) return;
    const next = pointOf(event);

    if (pointersRef.current.size === 1) {
      pointersRef.current.set(id, next);
      const dx = next.x - previous.x;
      const dy = next.y - previous.y;
      if (dx !== 0 || dy !== 0) {
        setView((prev) => ({ ...prev, tx: prev.tx + dx, ty: prev.ty + dy }));
      }
      return;
    }

    if (pointersRef.current.size === 2) {
      const other = Array.from(pointersRef.current.entries()).find(
        ([otherId]) => otherId !== id,
      )?.[1];
      if (other) {
        const prior = distance(previous, other);
        const updated = distance(next, other);
        pointersRef.current.set(id, next);
        if (prior > 0 && updated > 0) {
          setView((prev) => ({
            ...prev,
            scale: clampScale(prev.scale * (updated / prior)),
          }));
        }
        return;
      }
    }

    pointersRef.current.set(id, next);
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(idOf(event));
  };

  const resetView = () => setView({ scale: 1, tx: 0, ty: 0 });

  const zoomBy = (factor: number) =>
    setView((prev) => ({
      ...prev,
      scale: clampScale(prev.scale * factor),
    }));

  return (
    <div className="space-y-2" aria-label={label}>
      <div
        ref={containerRef}
        data-testid="zoomable-canvas"
        className="relative touch-none select-none overflow-hidden rounded-lg border border-white/10 bg-ink/40"
        style={{ touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <div
          data-testid="zoomable-content"
          style={{
            transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`,
            transformOrigin: "center center",
          }}
        >
          {children}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => zoomBy(1 / STEP)}
          disabled={view.scale <= MIN_SCALE}
          className="touch-target touch-target-y rounded-lg border border-white/15 px-3 text-sm hover:border-gold hover:text-gold disabled:opacity-40"
        >
          −
        </button>
        <span
          data-testid="zoom-scale"
          className="min-w-12 text-center text-xs text-muted"
        >
          {`${Math.round(view.scale * 100)}%`}
        </span>
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => zoomBy(STEP)}
          disabled={view.scale >= MAX_SCALE}
          className="touch-target touch-target-y rounded-lg border border-white/15 px-3 text-sm hover:border-gold hover:text-gold disabled:opacity-40"
        >
          +
        </button>
        <button
          type="button"
          aria-label="Reset view"
          onClick={resetView}
          className="touch-target touch-target-y rounded-lg border border-white/15 px-3 text-sm hover:border-gold hover:text-gold"
        >
          Reset view
        </button>
      </div>
    </div>
  );
}
