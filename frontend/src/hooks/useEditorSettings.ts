import { useCallback, useEffect, useState } from "react";

import {
  loadEditorSettings,
  normalizeEditorSettings,
  saveEditorSettings,
  type EditorSettings,
} from "../lib/editorSettings";

export function useEditorSettings(): [
  EditorSettings,
  (patch: Partial<EditorSettings>) => void,
] {
  const [settings, setSettings] = useState<EditorSettings>(() =>
    loadEditorSettings(),
  );

  useEffect(() => {
    saveEditorSettings(settings);
  }, [settings]);

  const update = useCallback((patch: Partial<EditorSettings>) => {
    setSettings((previous) =>
      normalizeEditorSettings({ ...previous, ...patch }),
    );
  }, []);

  return [settings, update];
}
