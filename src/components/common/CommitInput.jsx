import { useEffect, useState } from 'react';

/**
 * A text input (or a paragraph, with `multiline`) that saves on blur or Enter, so a half-typed value (a trailing
 * space, an emptied code) isn't validated mid-keystroke. `onCommit` returns
 * false to reject the value and restore the previous one.
 */
export default function CommitInput({ value, onCommit, multiline = false, ...rest }) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  function commit() {
    const next = draft.trim();
    if (next === value || onCommit(next) === false) setDraft(value);
    else setDraft(next);
  }

  const Tag = multiline ? 'textarea' : 'input';
  return (
    <Tag
      {...rest}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !multiline) event.currentTarget.blur();
      }}
    />
  );
}
