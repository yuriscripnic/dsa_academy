import { vi } from "vitest";

type Matcher = (query: string) => boolean;

interface FakeMediaQueryList {
  media: string;
  matches: boolean;
  onchange: ((event: MediaQueryListEvent) => void) | null;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
  addListener: (listener: () => void) => void;
  removeListener: (listener: () => void) => void;
  dispatchEvent: () => boolean;
  dispatch: () => void;
}

export function mockMatchMedia(initialMatcher: Matcher) {
  let matcher = initialMatcher;
  const lists = new Map<string, FakeMediaQueryList>();

  const createList = (query: string): FakeMediaQueryList => {
    const listeners = new Set<() => void>();
    const list: FakeMediaQueryList = {
      media: query,
      matches: matcher(query),
      onchange: null,
      addEventListener: (_type, listener) => {
        listeners.add(listener);
      },
      removeEventListener: (_type, listener) => {
        listeners.delete(listener);
      },
      addListener: (listener) => {
        listeners.add(listener);
      },
      removeListener: (listener) => {
        listeners.delete(listener);
      },
      dispatchEvent: () => {
        list.dispatch();
        return true;
      },
      dispatch: () => {
        const event = { matches: list.matches, media: query } as MediaQueryListEvent;
        for (const listener of [...listeners]) {
          listener();
        }
        list.onchange?.(event);
      },
    };
    return list;
  };

  const matchMedia = vi.fn((query: string) => {
    let list = lists.get(query);
    if (!list) {
      list = createList(query);
      lists.set(query, list);
    }
    return list;
  });

  window.matchMedia = matchMedia as unknown as typeof window.matchMedia;

  return {
    matchMedia,
    setMatcher(next: Matcher) {
      matcher = next;
      for (const list of lists.values()) {
        const nextMatches = matcher(list.media);
        if (nextMatches !== list.matches) {
          list.matches = nextMatches;
          list.dispatch();
        }
      }
    },
  };
}

export function installMatchMedia(matcher: Matcher) {
  return mockMatchMedia(matcher);
}
