import { Plus, X } from 'lucide-react';
import { INPUT_KINDS, blankInput, inputsProblem, missingInputs } from '../../live/inputs.js';
import Button from '../common/Button.jsx';

/** The settings of an HTML question: a name, what it is, and its value. */
export default function HtmlInputs({ html, inputs, onChange }) {
  const missing = missingInputs(html, inputs);
  const problem = inputsProblem(inputs);
  const set = (index, fields) =>
    onChange(inputs.map((input, i) => (i === index ? { ...input, ...fields } : input)));

  return (
    <div role="group" aria-label="Settings for your code" className="stack gap-sm">
      <div>
        <span className="label">Settings for your code</span>
        <p className="rules-about">
          Your script reads them by name, such as <code>qnahut.data.times</code>.
        </p>
      </div>
      {inputs.map(({ name, kind, value }, index) => {
        const spoken = name || `setting ${index + 1}`;
        return (
          <div key={index} className="html-input">
            <input
              className="input mono"
              placeholder="name"
              aria-label={`Name of setting ${index + 1}`}
              value={name}
              maxLength={40}
              spellCheck={false}
              onChange={({ target }) => set(index, { name: target.value.trim() })}
            />
            <select
              className="select"
              aria-label={`Kind of ${spoken}`}
              value={kind}
              onChange={({ target }) => set(index, blankInput(name, target.value))}
            >
              {INPUT_KINDS.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <Button
              variant="ghost"
              className="btn-icon"
              onClick={() => onChange(inputs.filter((_, i) => i !== index))}
              aria-label={`Remove ${spoken}`}
            >
              <X size={16} aria-hidden="true" />
            </Button>
            <InputValue
              kind={kind}
              value={value}
              label={`Value of ${spoken}`}
              onChange={(next) => set(index, { value: next })}
            />
          </div>
        );
      })}
      {problem && (
        <p role="alert" className="form-error">
          {problem}
        </p>
      )}
      <div className="row gap-sm wrap">
        {missing.map((name) => (
          <Button key={name} icon={Plus} onClick={() => onChange([...inputs, blankInput(name)])}>
            Add “{name}”
          </Button>
        ))}
        <Button variant="ghost" icon={Plus} onClick={() => onChange([...inputs, blankInput()])}>
          Add setting
        </Button>
      </div>
    </div>
  );
}

function InputValue({ kind, value, label, onChange }) {
  if (kind === 'yesno') {
    return (
      <label className="check">
        <input
          type="checkbox"
          aria-label={label}
          checked={value === true}
          onChange={({ target }) => onChange(target.checked)}
        />
        Yes
      </label>
    );
  }
  if (kind === 'list') {
    return (
      <textarea
        className="textarea"
        rows={4}
        placeholder="One on each line"
        aria-label={label}
        value={value}
        onChange={({ target }) => onChange(target.value)}
      />
    );
  }
  return (
    <input
      className="input"
      type={kind}
      step="any"
      aria-label={label}
      value={value}
      onChange={({ target }) =>
        onChange(kind === 'number' && target.value !== '' ? Number(target.value) : target.value)
      }
    />
  );
}
