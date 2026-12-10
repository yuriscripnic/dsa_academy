import CodeMirror from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";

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
        extensions={[python()]}
        onChange={onChange}
      />
    </div>
  );
}
