import { useId, useRef, useState } from 'react';
import { ArrowUp, Film, Image as ImageIcon, Music, Plus, Sparkles, X } from 'lucide-react';
import { PRESETS } from '../../live/presets.js';
import { fitPicture, readSound } from '../../utils/photo.js';
import Button from './Button.jsx';
import { readFileAsDataUrl } from './MediaUpload.jsx';

/** The boxes to fill in for one ready-made question; which ones is up to its preset. */
export default function PresetFields({ form, patch }) {
  const preset = PRESETS[form.preset];
  const [error, setError] = useState('');

  function set(key, value) {
    setError('');
    patch({ data: { ...form.data, [key]: value } });
  }

  function useExample() {
    const written = (data) => JSON.stringify(preset.clean(data));
    if (
      preset.problem(preset.clean(form.data), form.answer || '') === '' &&
      written(form.data) !== written(preset.data()) &&
      !window.confirm('Replace what you have written with the example?')
    )
      return;
    const { answer = '', ...example } = preset.example();
    patch({ ...example, answer });
  }

  return (
    <>
      <div className="preset-about">
        <p>{preset.about}</p>
        {preset.example && (
          <Button variant="ghost" icon={Sparkles} onClick={useExample}>
            Fill in an example
          </Button>
        )}
      </div>
      {preset.fields.map((field) => {
        const props = {
          field,
          value: form.data[field.key],
          onChange: (value) => set(field.key, value),
          onError: setError,
        };
        const Editor = EDITORS[field.kind];
        return <Editor key={field.key} {...props} form={form} />;
      })}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </>
  );
}

function FilePicker({ accept, label, icon, iconOnly = false, read, onChange, onError }) {
  const inputRef = useRef(null);

  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      onChange(await read(file));
    } catch (error) {
      onError(error.message);
    }
  }

  return (
    <>
      <Button
        icon={icon}
        className={iconOnly ? 'btn-icon' : ''}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
        onClick={() => inputRef.current?.click()}
      >
        {!iconOnly && label}
      </Button>
      <input ref={inputRef} type="file" accept={accept} hidden onChange={handleFile} />
    </>
  );
}

/** Rows that can be added, removed and moved up. `row` draws the boxes of one. */
function Rows({ label, rows, max, blank, addLabel, onChange, row }) {
  const setRow = (index, fields) =>
    onChange(rows.map((item, i) => (i === index ? { ...item, ...fields } : item)));

  function moveUp(index) {
    const next = [...rows];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    onChange(next);
  }

  return (
    <div role="group" aria-label={label}>
      <span className="label">{label}</span>
      <ol className="preset-rows">
        {rows.map((item, index) => (
          <li key={index}>
            <span className="order-number">{index + 1}</span>
            {row(item, index, (fields) => setRow(index, fields))}
            <Button
              variant="ghost"
              className="btn-icon"
              disabled={index === 0}
              onClick={() => moveUp(index)}
              aria-label={`Move ${index + 1} up`}
            >
              <ArrowUp size={16} aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              className="btn-icon"
              disabled={rows.length <= 2}
              onClick={() => onChange(rows.filter((_, i) => i !== index))}
              aria-label={`Remove ${index + 1}`}
            >
              <X size={16} aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ol>
      {rows.length < max && (
        <Button variant="ghost" icon={Plus} onClick={() => onChange([...rows, blank])}>
          {addLabel}
        </Button>
      )}
    </div>
  );
}

function CluesEditor({ field, value, onChange, onError }) {
  return (
    <Rows
      label={field.label}
      rows={value}
      max={field.max}
      blank={{ text: '' }}
      addLabel={field.kind === 'items' ? 'Add item' : 'Add clue'}
      onChange={onChange}
      row={(clue, index, set) =>
        clue.image ? (
          <span className="preset-picture">
            <img src={clue.image} alt={`Clue ${index + 1}`} />
            <Button variant="ghost" onClick={() => set({ image: null })}>
              Use words instead
            </Button>
          </span>
        ) : (
          <>
            <input
              className="input"
              aria-label={`${field.label}: ${index + 1}`}
              value={clue.text || ''}
              maxLength={200}
              onChange={(event) => set({ text: event.target.value })}
            />
            {field.pictures && (
              <FilePicker
                accept="image/*"
                label="Use a picture instead"
                iconOnly
                icon={ImageIcon}
                read={fitPicture}
                onChange={(image) => set({ image, text: '' })}
                onError={onError}
              />
            )}
          </>
        )
      }
    />
  );
}

function PairsEditor({ field, value, onChange }) {
  return (
    <Rows
      label={field.label}
      rows={value}
      max={field.max}
      blank={{ q: '', a: '' }}
      addLabel={field.add || 'Add question'}
      onChange={onChange}
      row={(item, index, set) => (
        <PairInputs item={item} name={`${index + 1}`} set={set} names={[field.left, field.right]} />
      )}
    />
  );
}

function PairInputs({ item, name, set, names: [left = 'Question', right = 'Answer'] = [] }) {
  return (
    <span className="preset-pair">
      <input
        className="input"
        placeholder={left}
        aria-label={`${left} ${name}`}
        value={item.q}
        maxLength={300}
        onChange={(event) => set({ q: event.target.value })}
      />
      <input
        className="input"
        placeholder={right}
        aria-label={`${right} ${name}`}
        value={item.a}
        maxLength={200}
        onChange={(event) => set({ a: event.target.value })}
      />
    </span>
  );
}

const MAX_TOPICS = 6;
const MAX_ROWS = 5;

function ColumnsEditor({ value: columns, onChange, form }) {
  const rows = Math.max(...columns.map(({ cells }) => cells.length));
  const blankCells = () => Array.from({ length: rows }, () => ({ q: '', a: '' }));
  const setColumn = (index, fields) =>
    onChange(columns.map((column, i) => (i === index ? { ...column, ...fields } : column)));

  return (
    <div className="stack gap-sm">
      {columns.map((column, c) => (
        <fieldset key={c} className="preset-topic">
          <div className="row gap-sm">
            <input
              className="input"
              placeholder={`Topic ${c + 1}`}
              aria-label={`Name of topic ${c + 1}`}
              value={column.name}
              maxLength={40}
              onChange={(event) => setColumn(c, { name: event.target.value })}
            />
            <Button
              variant="ghost"
              className="btn-icon"
              disabled={columns.length <= 2}
              onClick={() => onChange(columns.filter((_, i) => i !== c))}
              aria-label={`Remove topic ${c + 1}`}
            >
              <X size={16} aria-hidden="true" />
            </Button>
          </div>
          {column.cells.map((cell, r) => (
            <div key={r} className="row gap-sm">
              <span className="order-number">{form.pointsCorrect * (r + 1)}</span>
              <PairInputs
                item={cell}
                name={`${r + 1} of topic ${c + 1}`}
                set={(fields) =>
                  setColumn(c, {
                    cells: column.cells.map((old, i) => (i === r ? { ...old, ...fields } : old)),
                  })
                }
              />
            </div>
          ))}
        </fieldset>
      ))}
      <div className="row gap-sm wrap">
        {columns.length < MAX_TOPICS && (
          <Button
            variant="ghost"
            icon={Plus}
            onClick={() => onChange([...columns, { name: '', cells: blankCells() }])}
          >
            Add topic
          </Button>
        )}
        {rows < MAX_ROWS && (
          <Button
            variant="ghost"
            icon={Plus}
            onClick={() =>
              onChange(
                columns.map((column) => ({
                  ...column,
                  cells: [...column.cells, { q: '', a: '' }],
                })),
              )
            }
          >
            Add row
          </Button>
        )}
      </div>
    </div>
  );
}

const MAX_TOPIC_QUESTIONS = 10;

/** What is on the wheel. Each part may have questions of its own. */
function TopicsEditor({ field, value: topics, onChange }) {
  const setTopic = (index, fields) =>
    onChange(topics.map((topic, i) => (i === index ? { ...topic, ...fields } : topic)));

  return (
    <div role="group" aria-label={field.label} className="stack gap-sm">
      <span className="label">{field.label}</span>
      {topics.map((topic, t) => {
        const questions = topic.questions || [];
        const setQuestions = (next) => setTopic(t, { questions: next });
        return (
          <fieldset key={t} className="preset-topic is-wheel">
            <div className="row gap-sm">
              <input
                className="input"
                placeholder={`Topic ${t + 1}`}
                aria-label={`Name of topic ${t + 1}`}
                value={topic.text || ''}
                maxLength={60}
                onChange={(event) => setTopic(t, { text: event.target.value })}
              />
              <Button
                variant="ghost"
                className="btn-icon"
                disabled={topics.length <= 2}
                onClick={() => onChange(topics.filter((_, i) => i !== t))}
                aria-label={`Remove topic ${t + 1}`}
              >
                <X size={16} aria-hidden="true" />
              </Button>
            </div>
            {questions.map((question, q) => (
              <div key={q} className="row gap-sm">
                <PairInputs
                  item={question}
                  name={`${q + 1} of topic ${t + 1}`}
                  set={(fields) =>
                    setQuestions(questions.map((old, i) => (i === q ? { ...old, ...fields } : old)))
                  }
                />
                <Button
                  variant="ghost"
                  className="btn-icon"
                  onClick={() => setQuestions(questions.filter((_, i) => i !== q))}
                  aria-label={`Remove question ${q + 1} of topic ${t + 1}`}
                >
                  <X size={16} aria-hidden="true" />
                </Button>
              </div>
            ))}
            {questions.length < MAX_TOPIC_QUESTIONS && (
              <Button
                variant="ghost"
                icon={Plus}
                onClick={() => setQuestions([...questions, { q: '', a: '' }])}
              >
                Add question
              </Button>
            )}
          </fieldset>
        );
      })}
      {topics.length < field.max && (
        <Button
          variant="ghost"
          icon={Plus}
          onClick={() => onChange([...topics, { text: '', questions: [] }])}
        >
          Add topic
        </Button>
      )}
    </div>
  );
}

function PictureField({ field, value, onChange, onError }) {
  return (
    <div>
      <span className="label">{field.label}</span>
      {value && <img className="preset-preview" src={value} alt="Chosen" />}
      <FilePicker
        accept="image/*"
        label={value ? 'Change picture' : 'Choose picture'}
        icon={ImageIcon}
        read={fitPicture}
        onChange={onChange}
        onError={onError}
      />
    </div>
  );
}

function SoundField({ field, value, onChange, onError }) {
  return (
    <div>
      <span className="label">{field.label}</span>
      <div className="row gap-sm wrap">
        {value && <audio controls src={value} />}
        <FilePicker
          accept="audio/*"
          label={value ? 'Change sound' : 'Choose sound file'}
          icon={Music}
          read={readSound}
          onChange={onChange}
          onError={onError}
        />
      </div>
    </div>
  );
}

function FilmField({ field, value, onChange, onError }) {
  return (
    <div>
      <span className="label">{field.label}</span>
      {value && <video className="preset-preview" src={value} controls muted />}
      <FilePicker
        accept="video/*"
        label={value ? 'Change film' : 'Choose film'}
        icon={Film}
        read={readFileAsDataUrl}
        onChange={onChange}
        onError={onError}
      />
    </div>
  );
}

/** Where on the picture the game begins, chosen by clicking it. */
function SpotField({ field, value, onChange, form }) {
  if (!form.data.image) return null;
  const { x, y } = value || { x: 50, y: 50 };
  const place = (number) => Math.round(Math.min(100, Math.max(0, number)));

  function handleClick({ currentTarget, clientX, clientY, detail }) {
    if (!detail) return; // Enter has no place; the arrow keys move the mark.
    const box = currentTarget.getBoundingClientRect();
    onChange({
      x: place(((clientX - box.left) / box.width) * 100),
      y: place(((clientY - box.top) / box.height) * 100),
    });
  }

  function handleKey(event) {
    const move = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[
      event.key
    ];
    if (!move) return;
    event.preventDefault();
    onChange({ x: place(x + move[0]), y: place(y + move[1]) });
  }

  return (
    <div>
      <span className="label">{field.label}</span>
      <button
        type="button"
        className="preset-spot"
        aria-label={`${field.label}. Now ${x}% across and ${y}% down. Arrow keys move it.`}
        onClick={handleClick}
        onKeyDown={handleKey}
      >
        <img src={form.data.image} alt="" draggable={false} />
        <i style={{ left: `${x}%`, top: `${y}%` }} />
      </button>
    </div>
  );
}

function TextField({ field, value, onChange }) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>
        {field.label}
      </label>
      <input
        id={id}
        className="input"
        value={value || ''}
        maxLength={field.max}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function NumberInput({ field, value, onChange }) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>
        {field.label}
      </label>
      <input
        id={id}
        type="number"
        step={field.step}
        className="input preset-number"
        value={value ?? ''}
        onChange={({ target }) => onChange(target.value === '' ? '' : Number(target.value))}
      />
    </div>
  );
}

function DropField({ value, onChange }) {
  return (
    <div>
      <label className="label" htmlFor="q-drop">
        Points taken off with each step
      </label>
      <input
        id="q-drop"
        type="number"
        min={0}
        className="input preset-number"
        value={value}
        onChange={(event) => onChange(Math.max(0, Number(event.target.value)))}
      />
    </div>
  );
}

const EDITORS = {
  clues: CluesEditor,
  items: CluesEditor,
  pairs: PairsEditor,
  columns: ColumnsEditor,
  topics: TopicsEditor,
  picture: PictureField,
  sound: SoundField,
  drop: DropField,
  film: FilmField,
  spot: SpotField,
  text: TextField,
  number: NumberInput,
};
