import { useEffect, useState } from "react";

export interface VisualViewportMetrics {
  height: number;
  offsetTop: number;
  width: number;
  keyboardOpen: boolean;
}

const KEYBOARD_OPEN_THRESHOLD = 120;

function fallbackMetrics(): VisualViewportMetrics {
  if (typeof window === "undefined") {
    return { height: 0, offsetTop: 0, width: 0, keyboardOpen: false };
  }
  return {
    height: window.innerHeight,
    offsetTop: 0,
    width: window.innerWidth,
    keyboardOpen: false,
  };
}

function readMetrics(): VisualViewportMetrics {
  if (typeof window === "undefined") {
    return fallbackMetrics();
  }
  const viewport = window.visualViewport;
  if (!viewport) {
    return fallbackMetrics();
  }
  const height = viewport.height;
  return {
    height,
    offsetTop: viewport.offsetTop ?? 0,
    width: viewport.width,
    keyboardOpen: window.innerHeight - height > KEYBOARD_OPEN_THRESHOLD,
  };
}

export function useVisualViewport(active: boolean): VisualViewportMetrics {
  const [metrics, setMetrics] = useState<VisualViewportMetrics>(() =>
    active ? readMetrics() : fallbackMetrics(),
  );

  useEffect(() => {
    if (!active || typeof window === "undefined") {
      setMetrics(fallbackMetrics());
      return;
    }

    const update = () => setMetrics(readMetrics());
    update();

    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);

    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [active]);

  return metrics;
}
