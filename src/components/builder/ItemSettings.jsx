import { useState } from 'react';
import { Check as CheckIcon, Copy, Sparkles } from 'lucide-react';
import { canPounce, pouncePoints, rulesOf } from '../../../server/buzzer.js';
import { PRESETS } from '../../live/presets.js';
import Button from '../common/Button.jsx';
import MediaUpload from '../common/MediaUpload.jsx';
import PresetFields from '../common/PresetFields.jsx';
import HtmlInputs from './HtmlInputs.jsx';
import { EXTRA_KINDS, KIND_GROUPS, changeKind, hasMedia, kindKey } from './itemKinds.js';

const GUIDE_URL = 'https://vighneshn2008.github.io/qnahut/guides/questions.html';

const HTML_EXAMPLE = `<h2>Which animal is this?</h2>

<p data-step="1" data-points="30">It sleeps standing up</p>
<p data-step="2" data-points="20">It has a very long neck</p>
<p data-step="3" data-points="10">It is the tallest animal alive</p>

<h1 data-answer>Giraffe</h1>`;

/** Everything about a slide that isn't written on the slide itself. */
export default function ItemSettings({ form, patch, modes, onUpdateAll }) {
  const { isSlide } = form;
  const showsMedia = hasMedia(form.type);
  const isImageSlide = form.type === 'image-slide';
  const preset = form.type === 'html' ? PRESETS[form.preset] : null;
  const isHtml = form.type === 'html' && !preset;

  return (
    <div className="stack gap-md">
      <Field label="Type" id="q-type">
        <select
          id="q-type"
          className="select"
          value={kindKey(form)}
          onChange={(e) => patch(changeKind(form, e.target.value))}
        >
          {KIND_GROUPS.map(({ label, kinds }, i) => (
            <optgroup key={label} label={label}>
              {[...kinds, ...(i === 0 ? EXTRA_KINDS : [])].map(({ key, name }) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Field>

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

      {isHtml && (
        <HtmlInputs
          html={form.htmlContent}
          inputs={form.inputs || []}
          onChange={(inputs) => patch({ inputs })}
        />
      )}

      {((showsMedia && !isImageSlide) || isHtml) && (
        <Check
          label="Fill the whole screen"
          checked={form.fullscreenMedia === true}
          onChange={(fullscreenMedia) => patch({ fullscreenMedia })}
        />
      )}

      {showsMedia && (
        <div className="row gap-sm wrap">
          <div style={{ flex: 1, minWidth: 220 }}>
            <label className="label" htmlFor="q-media">
              {form.type.startsWith('video') ? 'Video' : 'Picture'}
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

          <Rules
            item={form}
            rules={rulesOf({ modes }, form)}
            onChange={(change) => patch({ modes: { ...form.modes, ...change } })}
            onUseEverywhere={(rules) => onUpdateAll({ modes: rules })}
          />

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
    </div>
  );
}

/** The rules that change with "Teams answer by". */
function answerBy(way, rules) {
  if (way === 'pounce') {
    return {
      pounce: true,
      requireTextAnswer: false,
      allowMultipleBuzzes: false,
      buzzer: false,
      passOn: 'next',
      passPoints: null,
    };
  }
  // Without buzzers there is nothing to open again, and the bounce belongs to the pounce.
  const dropsPass = rules.pounce || (way === 'aloud' && rules.passOn === 'open');
  return {
    pounce: false,
    requireTextAnswer: way === 'typed',
    buzzer: way !== 'aloud',
    ...(dropsPass && { passOn: '' }),
  };
}

/** How teams answer this question, and what the big screen shows beside it. */
function Rules({ item, rules, onChange, onUseEverywhere }) {
  const [copied, setCopied] = useState(false);
  const pounces = rules.pounce === true && canPounce(item);
  let answering = rules.buzzer ? 'buzz' : 'aloud';
  if (rules.requireTextAnswer) answering = 'typed';
  if (pounces) answering = 'pounce';
  const usual = pouncePoints(item, {});

  function change(next) {
    setCopied(false);
    onChange(next);
  }

  return (
    <div className="rules stack gap-sm">
      <Field label="Teams answer by" id="q-answering">
        <select
          id="q-answering"
          className="select"
          value={answering}
          onChange={({ target }) => change(answerBy(target.value, rules))}
        >
          <option value="buzz">Buzzing</option>
          <option value="typed">Typing on their phone</option>
          <option value="aloud">Talking, no buzzers</option>
          {canPounce(item) && <option value="pounce">Pounce, then bounce</option>}
        </select>
      </Field>
      {pounces && (
        <>
          <p className="rules-about">
            Teams that are sure type their answer on their phone first. The others get the question
            after that.
          </p>
          <div className="form-row">
            <OptionalNumber
              label="Pounce right"
              id="q-pounce-right"
              placeholder={usual.right}
              value={rules.pounceRight}
              onChange={(pounceRight) => change({ pounceRight })}
            />
            <OptionalNumber
              label="Pounce wrong"
              id="q-pounce-wrong"
              placeholder={usual.wrong}
              value={rules.pounceWrong}
              onChange={(pounceWrong) => change({ pounceWrong })}
            />
          </div>
          <Field label="After the pounce" id="q-after-pounce">
            <select
              id="q-after-pounce"
              className="select"
              value={rules.buzzer ? 'open' : 'next'}
              onChange={({ target }) =>
                change({ passOn: target.value, buzzer: target.value === 'open' })
              }
            >
              <option value="next">It goes from team to team</option>
              <option value="open">The other teams can buzz</option>
            </select>
          </Field>
        </>
      )}
      {(answering === 'buzz' || answering === 'typed') && (
        <>
          <Check
            label={answering === 'typed' ? 'Every team can answer' : 'More than one team can buzz'}
            checked={rules.allowMultipleBuzzes === true}
            onChange={(allowMultipleBuzzes) => change({ allowMultipleBuzzes })}
          />
          <Check
            label="Hide the question after the first buzz"
            checked={rules.hideQuestionAfterBuzz === true}
            onChange={(hideQuestionAfterBuzz) => change({ hideQuestionAfterBuzz })}
          />
        </>
      )}
      {(answering === 'buzz' || answering === 'aloud') && (
        <Field label="After a wrong answer" id="q-pass">
          <select
            id="q-pass"
            className="select"
            value={rules.passOn || ''}
            onChange={({ target }) => change({ passOn: target.value })}
          >
            <option value="">The question is over</option>
            {answering === 'buzz' && <option value="open">The other teams can buzz</option>}
            <option value="next">The next team gets it</option>
          </select>
        </Field>
      )}
      {(answering === 'buzz' || answering === 'aloud') && rules.passOn && (
        <OptionalNumber
          label="Points if right after passing"
          id="q-pass-points"
          placeholder="Same as before"
          value={rules.passPoints}
          onChange={(passPoints) => change({ passPoints })}
        />
      )}
      <div role="group" aria-labelledby="q-shows">
        <span className="label" id="q-shows">
          Show on the big screen
        </span>
        <div className="rules-shows">
          <Check
            label="Team tables"
            checked={rules.projectorTeams !== false}
            onChange={(projectorTeams) => change({ projectorTeams })}
          />
          <Check
            label="Scores"
            checked={rules.projectorLeaderboard}
            onChange={(projectorLeaderboard) => change({ projectorLeaderboard })}
          />
          <Check
            label="Timer"
            checked={rules.projectorTimer !== false}
            onChange={(projectorTimer) => change({ projectorTimer })}
          />
        </div>
      </div>
      <button
        type="button"
        className="link-button"
        onClick={() => {
          const {
            defaultTimer: _timer,
            leaderboard: _old,
            projectorBuzzer: _unused,
            ...own
          } = rules;
          onUseEverywhere(own);
          setCopied(true);
        }}
      >
        {copied ? <CheckIcon size={16} /> : <Copy size={16} />}
        {copied ? 'Every question now works this way' : 'Use this for every question'}
      </button>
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

/** A number that may be left empty, for the usual one shown in grey. */
function OptionalNumber({ label, id, placeholder, value, onChange }) {
  return (
    <Field label={label} id={id}>
      <input
        id={id}
        type="number"
        className="input"
        placeholder={placeholder}
        value={value ?? ''}
        onChange={({ target }) => onChange(target.value === '' ? null : Number(target.value))}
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
