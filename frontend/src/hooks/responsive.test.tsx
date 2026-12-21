import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

import { useDeviceLayout } from "./useDeviceLayout";
import { useMediaQuery } from "./useMediaQuery";
import { useVisualViewport } from "./useVisualViewport";

type MutableMql = MediaQueryList & {
  matches: boolean;
};

function createMockMql(query: string, matches: boolean) {
  const listeners = new Set<() => void>();
  const mql: MutableMql = {
    matches,
    media: query,
    onchange: null,
    addEventListener: vi.fn((event: string, listener: EventListener) => {
      if (event === "change") {
        listeners.add(listener as () => void);
      }
    }),
    removeEventListener: vi.fn((event: string, listener: EventListener) => {
      if (event === "change") {
        listeners.delete(listener as () => void);
      }
    }),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };

  return {
    mql,
    setMatches(value: boolean) {
      mql.matches = value;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

function stubMatchMedia(matchesFor: (query: string) => boolean) {
  const lists = new Map<string, ReturnType<typeof createMockMql>>();
  const matchMedia = vi.fn((query: string) => {
    let entry = lists.get(query);
    if (!entry) {
      entry = createMockMql(query, matchesFor(query));
      lists.set(query, entry);
    }
    return entry.mql;
  });
  window.matchMedia = matchMedia as unknown as typeof window.matchMedia;
  return { matchMedia, lists };
}

class FakeVisualViewport extends EventTarget {
  height: number;
  width: number;
  offsetTop: number;

  constructor(init: { height: number; width: number; offsetTop?: number }) {
    super();
    this.height = init.height;
    this.width = init.width;
    this.offsetTop = init.offsetTop ?? 0;
  }
}

const originalMatchMedia = window.matchMedia;
const originalVisualViewport = Object.getOwnPropertyDescriptor(
  window,
  "visualViewport",
);
const originalInnerHeight = Object.getOwnPropertyDescriptor(
  window,
  "innerHeight",
);
const originalInnerWidth = Object.getOwnPropertyDescriptor(
  window,
  "innerWidth",
);

function setWindowSize(width: number, height: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    writable: true,
    value: height,
  });
}

function setVisualViewport(viewport: FakeVisualViewport | undefined) {
  Object.defineProperty(window, "visualViewport", {
    configurable: true,
    writable: true,
    value: viewport,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  if (originalMatchMedia === undefined) {
    Reflect.deleteProperty(window, "matchMedia");
  } else {
    window.matchMedia = originalMatchMedia;
  }
  if (originalVisualViewport) {
    Object.defineProperty(window, "visualViewport", originalVisualViewport);
  } else {
    Reflect.deleteProperty(window, "visualViewport");
  }
  if (originalInnerHeight) {
    Object.defineProperty(window, "innerHeight", originalInnerHeight);
  }
  if (originalInnerWidth) {
    Object.defineProperty(window, "innerWidth", originalInnerWidth);
  }
});

describe("useMediaQuery", () => {
  test("returns false when matchMedia is unavailable", () => {
    Reflect.deleteProperty(window, "matchMedia");
    const { result } = renderHook(() => useMediaQuery("(max-width: 767px)"));
    expect(result.current).toBe(false);
  });

  test("returns matches and reacts to change events", () => {
    const entry = createMockMql("(max-width: 767px)", false);
    window.matchMedia = vi.fn(
      () => entry.mql,
    ) as unknown as typeof window.matchMedia;

    const { result, unmount } = renderHook(() =>
      useMediaQuery("(max-width: 767px)"),
    );
    expect(result.current).toBe(false);
    expect(entry.mql.addEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function),
    );

    act(() => entry.setMatches(true));
    expect(result.current).toBe(true);

    act(() => entry.setMatches(false));
    expect(result.current).toBe(false);

    unmount();
    expect(entry.mql.removeEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function),
    );
  });

  test("re-evaluates when the query changes", () => {
    const { lists } = stubMatchMedia((query) => query.includes("767"));
    const { result, rerender } = renderHook(
      ({ query }) => useMediaQuery(query),
      { initialProps: { query: "(max-width: 767px)" } },
    );
    expect(result.current).toBe(true);

    rerender({ query: "(min-width: 1200px)" });
    expect(result.current).toBe(false);
    expect(lists.size).toBe(2);
  });

  test("falls back to legacy addListener", () => {
    const listeners: Array<() => void> = [];
    const mql = {
      matches: false,
      media: "(max-width: 767px)",
      onchange: null,
      addEventListener: undefined,
      removeEventListener: undefined,
      addListener: vi.fn((listener: () => void) => listeners.push(listener)),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
    window.matchMedia = vi.fn(
      () => mql,
    ) as unknown as typeof window.matchMedia;

    const { result, unmount } = renderHook(() =>
      useMediaQuery("(max-width: 767px)"),
    );
    expect(mql.addListener).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(false);

    mql.matches = true;
    act(() => listeners.forEach((listener) => listener()));
    expect(result.current).toBe(true);

    unmount();
    expect(mql.removeListener).toHaveBeenCalledTimes(1);
  });
});

describe("useDeviceLayout", () => {
  test("returns phone for phone query", () => {
    stubMatchMedia((query) => query === "(max-width: 767px)");
    const { result } = renderHook(() => useDeviceLayout());
    expect(result.current).toBe("phone");
  });

  test("returns tablet-portrait for tablet portrait query", () => {
    stubMatchMedia(
      (query) => query === "(min-width: 768px) and (max-width: 1023px)",
    );
    const { result } = renderHook(() => useDeviceLayout());
    expect(result.current).toBe("tablet-portrait");
  });

  test("returns tablet-landscape for coarse landscape query", () => {
    stubMatchMedia(
      (query) =>
        query ===
        "(pointer: coarse) and (orientation: landscape) and (min-width: 1024px)",
    );
    const { result } = renderHook(() => useDeviceLayout());
    expect(result.current).toBe("tablet-landscape");
  });

  test("returns desktop when nothing matches", () => {
    stubMatchMedia(() => false);
    const { result } = renderHook(() => useDeviceLayout());
    expect(result.current).toBe("desktop");
  });

  test("returns desktop when matchMedia is unavailable", () => {
    Reflect.deleteProperty(window, "matchMedia");
    const { result } = renderHook(() => useDeviceLayout());
    expect(result.current).toBe("desktop");
  });
});

describe("useVisualViewport", () => {
  test("returns fallback metrics when inactive", () => {
    setWindowSize(390, 844);
    setVisualViewport(new FakeVisualViewport({ height: 500, width: 390 }));
    const { result } = renderHook(() => useVisualViewport(false));
    expect(result.current).toEqual({
      height: 844,
      offsetTop: 0,
      width: 390,
      keyboardOpen: false,
    });
  });

  test("uses visualViewport metrics when active and updates on events", () => {
    setWindowSize(390, 844);
    const viewport = new FakeVisualViewport({
      height: 844,
      width: 390,
      offsetTop: 0,
    });
    setVisualViewport(viewport);

    const { result } = renderHook(() => useVisualViewport(true));
    expect(result.current).toEqual({
      height: 844,
      offsetTop: 0,
      width: 390,
      keyboardOpen: false,
    });

    viewport.height = 500;
    viewport.offsetTop = 40;
    act(() => {
      viewport.dispatchEvent(new Event("resize"));
    });
    expect(result.current).toEqual({
      height: 500,
      offsetTop: 40,
      width: 390,
      keyboardOpen: true,
    });

    viewport.offsetTop = 12;
    act(() => {
      viewport.dispatchEvent(new Event("scroll"));
    });
    expect(result.current.offsetTop).toBe(12);
  });

  test("keyboardOpen uses 120px threshold", () => {
    setWindowSize(390, 844);
    const viewport = new FakeVisualViewport({ height: 724, width: 390 });
    setVisualViewport(viewport);

    const { result } = renderHook(() => useVisualViewport(true));
    expect(result.current.keyboardOpen).toBe(false);

    viewport.height = 723;
    act(() => {
      viewport.dispatchEvent(new Event("resize"));
    });
    expect(result.current.keyboardOpen).toBe(true);
  });

  test("responds to window resize events", () => {
    setWindowSize(390, 844);
    const viewport = new FakeVisualViewport({ height: 844, width: 390 });
    setVisualViewport(viewport);

    const { result } = renderHook(() => useVisualViewport(true));
    viewport.width = 844;
    viewport.height = 390;
    setWindowSize(844, 390);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(result.current.width).toBe(844);
    expect(result.current.height).toBe(390);
  });

  test("removes listeners on unmount", () => {
    setWindowSize(390, 844);
    const viewport = new FakeVisualViewport({ height: 844, width: 390 });
    setVisualViewport(viewport);
    const vvAdd = vi.spyOn(viewport, "addEventListener");
    const vvRemove = vi.spyOn(viewport, "removeEventListener");
    const windowAdd = vi.spyOn(window, "addEventListener");
    const windowRemove = vi.spyOn(window, "removeEventListener");

    const { unmount } = renderHook(() => useVisualViewport(true));
    expect(vvAdd).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(vvAdd).toHaveBeenCalledWith("scroll", expect.any(Function));
    expect(windowAdd).toHaveBeenCalledWith("resize", expect.any(Function));

    unmount();
    expect(vvRemove).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(vvRemove).toHaveBeenCalledWith("scroll", expect.any(Function));
    expect(windowRemove).toHaveBeenCalledWith("resize", expect.any(Function));
  });

  test("falls back to window metrics without visualViewport", () => {
    setWindowSize(390, 844);
    setVisualViewport(undefined);
    const { result } = renderHook(() => useVisualViewport(true));
    expect(result.current).toEqual({
      height: 844,
      offsetTop: 0,
      width: 390,
      keyboardOpen: false,
    });
  });
});
