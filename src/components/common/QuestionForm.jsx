import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { QUESTION_TYPES, SLIDE_TYPES, createQuestion } from '../../utils/quizFactory.js';
import { PRESETS, finishPreset, presetProblem, startPreset } from '../../live/presets.js';
import Button from './Button.jsx';
import MediaUpload from './MediaUpload.jsx';
import PresetFields from './PresetFields.jsx';

const TYPE_LABELS = {
  text: 'Text question',
  image: 'Image question',
  video: 'Video question',
  'image-only': 'Image only',
  'video-only': 'Video only',
  html: 'Your own HTML',
  'round-header': 'Round header (slide)',
  info: 'Info slide',
  'image-slide': 'Full-screen image (slide)',
};

const GUIDE_URL = 'https://github.com/vighneshn2008/qnahut/blob/main/docs/html-questions.md';

const PRESET_VALUE = 'preset:';

const HTML_EXAMPLE = `<h2>Which animal is this?</h2>

<p data-step="1" data-points="30">It sleeps standing up</p>
<p data-step="2" data-points="20">It has a very long neck</p>
<p data-step="3" data-points="10">It is the tallest animal alive</p>

<h1 data-answer>Giraffe</h1>`;

const TYPE_GROUPS = [
  { label: 'Questions', types: QUESTION_TYPES },
  { label: 'Slides (not scored)', types: SLIDE_TYPES },
];

/**
 * Controlled form for creating or editing a single item in the running
 * order — a scored question, or a non-scored slide (round header / info).
 * Pass `question` to edit in place, or omit it to create a new one.
 */
export default function QuestionForm({ question, defaultTimer = 30, onSave, onCancel }) {
  const [form, setForm] = useState(() => question || createQuestion({ timer: defaultTimer }));
  const isSlide = SLIDE_TYPES.includes(form.type);
  const needsMedia = ['image', 'video', 'image-only', 'video-only', 'image-slide'].includes(
    form.type,
  );
  const isImageSlide = form.type === 'image-slide';
  const preset = form.type === 'html' ? PRESETS[form.preset] : null;
  const isHtml = form.type === 'html' && !preset;
  const needsText = !isSlide && !isHtml && !preset && !form.type.endsWith('-only');

  function patch(fields) {
    setForm((prev) => ({ ...prev, ...fields }));
  }

  function handleTypeChange(type) {
    if (type.startsWith(PRESET_VALUE)) {
      patch(startPreset(type.slice(PRESET_VALUE.length)));
      return;
    }
    // Leaving a preset: its question, answer and data make no sense elsewhere.
    if (form.preset) patch({ preset: '', data: null, text: '', answer: '' });
    const kind = (value) => (value.startsWith('video') ? 'video' : 'image');
    // A picture can't stay attached to a video question, or the reverse.
    const media = kind(type) === kind(form.type) ? {} : { mediaData: null, mediaLabel: '' };
    patch({ type, isSlide: SLIDE_TYPES.includes(type), ...media });
  }

  function handleSave() {
    const done = preset ? finishPreset(form) : form;
    onSave({ ...done, isSlide, timer: form.timer > 0 ? Math.round(form.timer) : defaultTimer });
  }

  const problem = preset ? presetProblem(form) : '';
  const canSave = preset
    ? !problem
    : isImageSlide
      ? Boolean(form.mediaData)
      : isSlide
        ? form.text.trim().length > 0
        : isHtml
          ? form.htmlContent.trim().length > 0
          : !needsText || form.text.trim().length > 0;

  return (
    <div className="stack gap-sm">
      <div>
        <label className="label" htmlFor="q-type">
          Item type
        </label>
        <select
          id="q-type"
          className="select"
          value={preset ? `${PRESET_VALUE}${form.preset}` : form.type}
          onChange={(e) => handleTypeChange(e.target.value)}
        >
          {TYPE_GROUPS.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.types.map((type) => (
                <option key={type} value={type}>
                  {TYPE_LABELS[type]}
                </option>
              ))}
            </optgroup>
          ))}
          <optgroup label="Ready-made games">
            {Object.entries(PRESETS).map(([key, { name }]) => (
              <option key={key} value={`${PRESET_VALUE}${key}`}>
                {name}
              </option>
            ))}
          </optgroup>
        </select>
      </div>

      {preset && (
        <Field label="Title on the big screen" id="q-heading">
          <input
            id="q-heading"
            className="input"
            value={form.text}
            onChange={(e) => patch({ text: e.target.value })}
          />
        </Field>
      )}
      {preset && <PresetFields key={form.preset} form={form} patch={patch} />}

      {isSlide && !isImageSlide && (
        <>
          <div>
            <label className="label" htmlFor="q-title">
              Title
            </label>
            <textarea
              id="q-title"
              className="textarea"
              rows={2}
              placeholder={form.type === 'round-header' ? 'Round 2' : 'Info'}
              value={form.text}
              onChange={(e) => patch({ text: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="q-body">
              Body text
            </label>
            <textarea
              id="q-body"
              className="textarea"
              rows={3}
              placeholder="Shown under the title on the shared screen."
              value={form.body}
              onChange={(e) => patch({ body: e.target.value })}
            />
          </div>
        </>
      )}

      {needsText && (
        <div>
          <label className="label" htmlFor="q-text">
            Question text
          </label>
          <textarea
            id="q-text"
            className="textarea"
            rows={2}
            value={form.text}
            onChange={(e) => patch({ text: e.target.value })}
          />
        </div>
      )}

      {isHtml && (
        <div>
          <label className="label" htmlFor="q-html">
            HTML content
          </label>
          <textarea
            id="q-html"
            className="textarea mono"
            rows={6}
            placeholder="<h2>Your question</h2>"
            value={form.htmlContent}
            onChange={(e) => patch({ htmlContent: e.target.value })}
          />
          <div className="preset-about">
            <p>
              Mark parts with <code>data-step</code> to show them one at a time, or use{' '}
              <code>qnahut</code> in a script to change scores.{' '}
              <a href={GUIDE_URL} target="_blank" rel="noreferrer">
                Read the guide
              </a>
            </p>
            {!form.htmlContent.trim() && (
              <Button
                variant="ghost"
                icon={Sparkles}
                onClick={() => patch({ htmlContent: HTML_EXAMPLE, answer: 'Giraffe' })}
              >
                Fill in an example
              </Button>
            )}
          </div>
        </div>
      )}

      {((needsMedia && !isImageSlide) || isHtml) && (
        <label className="row gap-sm" style={{ cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={form.fullscreenMedia === true}
            onChange={(e) => patch({ fullscreenMedia: e.target.checked })}
          />
          Display {isHtml ? 'HTML content' : 'media'} full screen on projector
        </label>
      )}

      {needsMedia && (
        <div className="row gap-sm wrap">
          <div style={{ flex: 1, minWidth: 220 }}>
            <label className="label" htmlFor="q-media">
              {form.type.startsWith('video') ? 'Video file' : 'Image file'}
            </label>
            <MediaUpload
              accept={form.type.startsWith('video') ? 'video/*' : 'image/*'}
              value={form.mediaData}
              onChange={(dataUrl, name) =>
                patch({ mediaData: dataUrl, mediaLabel: name || form.mediaLabel })
              }
              label={form.mediaData ? 'Replace file' : 'Upload file'}
            />
            <textarea
              className="textarea"
              rows={2}
              style={{ marginTop: 8 }}
              placeholder="Fallback label shown if no file is uploaded"
              value={form.mediaLabel}
              onChange={(e) => patch({ mediaLabel: e.target.value })}
            />
          </div>
          {form.type.startsWith('image') && (
            <div style={{ width: 140 }}>
              <label className="label" htmlFor="q-fit">
                Image fit
              </label>
              <select
                id="q-fit"
                className="select"
                value={form.imageFit}
                onChange={(e) => patch({ imageFit: e.target.value })}
              >
                <option value="contain">Contain</option>
                <option value="cover">Cover</option>
              </select>
            </div>
          )}
        </div>
      )}

      {!isSlide && (
        <>
          {!preset?.ownAnswer && (
            <Field label="Answer" id="q-answer">
              <input
                id="q-answer"
                className="input"
                value={form.answer}
                onChange={(e) => patch({ answer: e.target.value })}
              />
            </Field>
          )}
          <div className="form-row">
            <NumberField
              label="Seconds"
              id="q-timer"
              min={1}
              value={form.timer || ''}
              onChange={(timer) => patch({ timer })}
            />
            <NumberField
              label={preset?.points?.right || 'Points if right'}
              id="q-points-correct"
              value={form.pointsCorrect}
              onChange={(pointsCorrect) => patch({ pointsCorrect })}
            />
            <NumberField
              label="Points if wrong"
              id="q-points-wrong"
              value={form.pointsWrong}
              onChange={(pointsWrong) => patch({ pointsWrong })}
            />
          </div>

          <details className="more">
            <summary>More options</summary>
            <div className="stack gap-md">
              <div className="form-row">
                <NumberField
                  label="Round number"
                  id="q-round"
                  value={form.round}
                  onChange={(round) => patch({ round })}
                />
                <Field label="Round name" id="q-round-name">
                  <input
                    id="q-round-name"
                    className="input"
                    placeholder="Picture round"
                    value={form.roundName}
                    onChange={(e) => patch({ roundName: e.target.value })}
                  />
                </Field>
                <Field label="Show the answer" id="q-show-answer">
                  <select
                    id="q-show-answer"
                    className="select"
                    value={form.showAnswer}
                    onChange={(e) => patch({ showAnswer: e.target.value })}
                  >
                    <option value="after-scoring">After scoring</option>
                    <option value="on-timer-end">When the timer ends</option>
                    <option value="manual">Only when I choose</option>
                  </select>
                </Field>
              </div>
              <div className="form-row">
                <Check
                  label="Allow part marks"
                  checked={form.allowPartial}
                  onChange={(allowPartial) => patch({ allowPartial })}
                />
                {form.allowPartial && (
                  <NumberField
                    label="Part marks"
                    id="q-points-partial"
                    value={form.pointsPartial}
                    onChange={(pointsPartial) => patch({ pointsPartial })}
                  />
                )}
              </div>
              <Check
                label="Hide the question when the timer ends"
                checked={form.hideAfterTimer === true}
                onChange={(hideAfterTimer) => patch({ hideAfterTimer })}
              />
              <Check
                label="Tiebreaker: Next skips it, and you open it yourself if you need it"
                checked={form.tiebreaker}
                onChange={(tiebreaker) => patch({ tiebreaker })}
              />
            </div>
          </details>
        </>
      )}

      {problem && <p className="form-hint">{problem}</p>}

      <div className="row gap-sm" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button variant="primary" onClick={handleSave} disabled={!canSave}>
          {question ? 'Save' : 'Add'}
        </Button>
      </div>
    </div>
  );
}

function Field({ label, id, children }) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}

function NumberField({ label, id, onChange, ...rest }) {
  return (
    <Field label={label} id={id}>
      <input
        id={id}
        type="number"
        className="input"
        onChange={(event) => onChange(Number(event.target.value))}
        {...rest}
      />
    </Field>
  );
}

function Check({ label, checked, onChange }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
