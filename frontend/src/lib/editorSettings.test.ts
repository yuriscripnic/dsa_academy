import { describe, expect, test, vi } from "vitest";

import {
  DEFAULT_EDITOR_SETTINGS,
  EDITOR_SETTINGS_KEY,
  loadEditorSettings,
  normalizeEditorSettings,
  saveEditorSettings,
  type EditorSettings,
} from "./editorSettings";

describe("normalizeEditorSettings", () => {
  test("returns defaults for missing or non-object input", () => {
    expect(normalizeEditorSettings(undefined)).toEqual(
      DEFAULT_EDITOR_SETTINGS,
    );
    expect(normalizeEditorSettings(null)).toEqual(DEFAULT_EDITOR_SETTINGS);
    expect(normalizeEditorSettings("nope")).toEqual(DEFAULT_EDITOR_SETTINGS);
    expect(normalizeEditorSettings([1, 2])).toEqual(DEFAULT_EDITOR_SETTINGS);
    expect(normalizeEditorSettings({})).toEqual(DEFAULT_EDITOR_SETTINGS);
  });

  test("clamps and rounds fontSize to 12..20", () => {
    expect(normalizeEditorSettings({ fontSize: 8 }).fontSize).toBe(12);
    expect(normalizeEditorSettings({ fontSize: 100 }).fontSize).toBe(20);
    expect(normalizeEditorSettings({ fontSize: 13.6 }).fontSize).toBe(14);
    expect(normalizeEditorSettings({ fontSize: 12.2 }).fontSize).toBe(12);
    expect(normalizeEditorSettings({ fontSize: 19.5 }).fontSize).toBe(20);
  });

  test("falls back for invalid fontSize types", () => {
    expect(normalizeEditorSettings({ fontSize: "16" }).fontSize).toBe(14);
    expect(normalizeEditorSettings({ fontSize: Number.NaN }).fontSize).toBe(14);
    expect(
      normalizeEditorSettings({ fontSize: Number.POSITIVE_INFINITY }).fontSize,
    ).toBe(14);
  });

  test("validates booleans and theme", () => {
    expect(
      normalizeEditorSettings({
        fontSize: 16,
        softWrap: true,
        lineNumbers: false,
        theme: "light",
      }),
    ).toEqual({
      fontSize: 16,
      softWrap: true,
      lineNumbers: false,
      theme: "light",
    });

    expect(
      normalizeEditorSettings({
        softWrap: "yes",
        lineNumbers: 0,
        theme: "sepia",
      }),
    ).toEqual(DEFAULT_EDITOR_SETTINGS);
  });
});

describe("loadEditorSettings / saveEditorSettings", () => {
  test("loads defaults when storage is empty or corrupt", () => {
    const empty = { getItem: vi.fn(() => null) };
    expect(loadEditorSettings(empty)).toEqual(DEFAULT_EDITOR_SETTINGS);

    const corrupt = { getItem: vi.fn(() => "{not json") };
    expect(loadEditorSettings(corrupt)).toEqual(DEFAULT_EDITOR_SETTINGS);

    const primitive = { getItem: vi.fn(() => "42") };
    expect(loadEditorSettings(primitive)).toEqual(DEFAULT_EDITOR_SETTINGS);

    const throwing = {
      getItem: vi.fn(() => {
        throw new Error("blocked");
      }),
    };
    expect(loadEditorSettings(throwing)).toEqual(DEFAULT_EDITOR_SETTINGS);
  });

  test("saves and loads a round-trip", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };
    const settings: EditorSettings = {
      fontSize: 18,
      softWrap: true,
      lineNumbers: false,
      theme: "light",
    };

    saveEditorSettings(settings, storage);

    expect(store.has(EDITOR_SETTINGS_KEY)).toBe(true);
    expect(loadEditorSettings(storage)).toEqual(settings);
  });

  test("save swallows storage errors", () => {
    const storage = {
      setItem: vi.fn(() => {
        throw new Error("quota exceeded");
      }),
    };
    expect(() => saveEditorSettings(DEFAULT_EDITOR_SETTINGS, storage)).not.toThrow();
    expect(storage.setItem).toHaveBeenCalledWith(
      EDITOR_SETTINGS_KEY,
      JSON.stringify(DEFAULT_EDITOR_SETTINGS),
    );
  });
});
