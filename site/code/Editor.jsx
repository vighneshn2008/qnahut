import { highlight } from './highlight.jsx';

/** A small code editor: a plain text box over the same text in colour. */
export default function Editor({ value, onChange, label }) {
  const lines = value.split('\n').length;
  return (
    <div className="editor">
      <pre className="editor-numbers" aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => `${i + 1}\n`)}
      </pre>
      <div className="editor-text">
        <pre aria-hidden="true">
          {highlight(value)}
          {'\n'}
        </pre>
        <textarea
          aria-label={label}
          value={value}
          wrap="off"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          onChange={({ target }) => onChange(target.value)}
        />
      </div>
    </div>
  );
}
