import { autocompletion } from "@codemirror/autocomplete";
import { python } from "@codemirror/lang-python";
import CodeMirror from "@uiw/react-codemirror";

import { pythonCompletions } from "./pythonCompletion";

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
}

export function CodeEditor({ value, onChange }: CodeEditorProps) {
  return (
    <div
      data-testid="code-editor"
      className="overflow-hidden rounded-xl border border-white/10"
    >
      <CodeMirror
        value={value}
        height="360px"
        theme="dark"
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
