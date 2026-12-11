import { autocompletion } from "@codemirror/autocomplete";
import { python } from "@codemirror/lang-python";
import CodeMirror from "@uiw/react-codemirror";

import { pythonCompletions } from "./pythonCompletion";

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function CodeEditor({ value, onChange, disabled }: CodeEditorProps) {
  return (
    <div
      data-testid="code-editor"
      className="overflow-hidden rounded-xl border border-white/10"
    >
      <CodeMirror
        value={value}
        height="360px"
        theme="dark"
        editable={!disabled}
        basicSetup={{ autocompletion: false }}
        extensions={[
          python(),
          autocompletion({ override: [pythonCompletions] }),
        ]}
        onChange={onChange}
      />
    </div>
  );
}
