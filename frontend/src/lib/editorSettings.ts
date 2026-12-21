export interface EditorSettings {
  fontSize: number;
  softWrap: boolean;
  lineNumbers: boolean;
  theme: "dark" | "light";
}

export const DEFAULT_EDITOR_SETTINGS: EditorSettings = {
  fontSize: 14,
  softWrap: false,
  lineNumbers: true,
  theme: "dark",
};

export const EDITOR_SETTINGS_KEY = "dsa-academy:editor-settings";

const MIN_FONT_SIZE = 12;
const MAX_FONT_SIZE = 20;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeEditorSettings(raw: unknown): EditorSettings {
  if (!isRecord(raw)) {
    return { ...DEFAULT_EDITOR_SETTINGS };
  }

  const rawFontSize = raw.fontSize;
  let fontSize = DEFAULT_EDITOR_SETTINGS.fontSize;
  if (typeof rawFontSize === "number" && Number.isFinite(rawFontSize)) {
    fontSize = Math.min(
      MAX_FONT_SIZE,
      Math.max(MIN_FONT_SIZE, Math.round(rawFontSize)),
    );
  }

  const softWrap =
    typeof raw.softWrap === "boolean"
      ? raw.softWrap
      : DEFAULT_EDITOR_SETTINGS.softWrap;
  const lineNumbers =
    typeof raw.lineNumbers === "boolean"
      ? raw.lineNumbers
      : DEFAULT_EDITOR_SETTINGS.lineNumbers;
  const theme = raw.theme === "light" ? "light" : "dark";

  return { fontSize, softWrap, lineNumbers, theme };
}

export function loadEditorSettings(
  storage?: Pick<Storage, "getItem">,
): EditorSettings {
  try {
    const target =
      storage ??
      (typeof window !== "undefined" ? window.localStorage : undefined);
    if (!target) {
      return { ...DEFAULT_EDITOR_SETTINGS };
    }
    const stored = target.getItem(EDITOR_SETTINGS_KEY);
    if (!stored) {
      return { ...DEFAULT_EDITOR_SETTINGS };
    }
    return normalizeEditorSettings(JSON.parse(stored));
  } catch {
    return { ...DEFAULT_EDITOR_SETTINGS };
  }
}

export function saveEditorSettings(
  settings: EditorSettings,
  storage?: Pick<Storage, "setItem">,
): void {
  try {
    const target =
      storage ??
      (typeof window !== "undefined" ? window.localStorage : undefined);
    if (!target) {
      return;
    }
    target.setItem(EDITOR_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage may be unavailable or throw in private mode; settings are optional.
  }
}
