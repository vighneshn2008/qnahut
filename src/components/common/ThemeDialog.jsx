import { useRef, useState } from 'react';
import {
  CloudFog,
  Copy,
  Download,
  Flame,
  LampCeiling,
  PartyPopper,
  Play,
  Rocket,
  Sparkles,
  Sun,
  Target,
  Undo2,
  Upload,
  Vibrate,
  X,
  Zap,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';
import { EFFECT_OPTIONS, FONT_SETS, SHOW_EFFECTS, THEME_PRESETS } from '../../data/defaultTheme.js';
import { contrast, mix, readableOn, readingProblems, shadesOf } from '../../utils/colour.js';
import {
  applyPreset,
  downloadThemeJson,
  mergeTheme,
  readThemeFile,
  themeToCssVars,
} from '../../utils/theme.js';
import { createQuestion } from '../../utils/quizFactory.js';
import { playBuzz, playSound } from '../../utils/sound.js';
import Slide from '../builder/Slide.jsx';
import PressEffects from '../team/PressEffects.jsx';
import Button from './Button.jsx';
import Buzzer from './Buzzer.jsx';
import { readFileAsDataUrl } from './MediaUpload.jsx';
import Modal from './Modal.jsx';

const SAMPLE = createQuestion({ text: 'Which city has the Colosseum?', roundName: 'Capitals' });
const OWN_NAME = 'My theme';

const MAIN_COLOURS = [
  ['bgVoid', 'Background'],
  ['accentPrimary', 'Main colour'],
  ['accentSecondary', 'Second colour'],
  ['textPrimary', 'Text'],
];
const OTHER_COLOURS = [
  ['bgPanel', 'Panels'],
  ['bgRaised', 'Buttons and cards'],
  ['border', 'Lines'],
  ['textMuted', 'Quiet text'],
  ['accentSuccess', 'Right answer'],
  ['accentWarn', 'Warning'],
];
const EFFECTS = [
  ['background', 'Background behind the pages'],
  ['entrance', 'How questions appear'],
  ['buzzer', 'Buzzer on the phones'],
  ['motion', 'Movement'],
];

const EFFECT_ICONS = {
  fire: Flame,
  sparks: Sparkles,
  smoke: CloudFog,
  fireworks: Rocket,
  lightning: Zap,
  confetti: PartyPopper,
  flashes: Sun,
  ripples: Target,
  spotlights: LampCeiling,
  shake: Vibrate,
};

/** Everything about the look, beside a small copy of the show. Changes apply at once. */
export default function ThemeDialog({ onClose }) {
  const { theme, setTheme } = useTheme();
  const [before] = useState(theme);
  const buzzerRef = useRef(null);
  const pressRef = useRef(null);
  const { colors, effects } = theme;
  const problems = readingProblems(colors);
  const changed = JSON.stringify(before) !== JSON.stringify(theme);

  const patch = (fields) => setTheme({ ...theme, ...fields });
  const setEffects = (fields) => patch({ effects: { ...effects, ...fields } });
  const areAllOn = SHOW_EFFECTS.every(([name]) => effects[name]);

  /** Whatever is switched on shows itself, on the buzzer of the preview. */
  function switchEffect(name, isOn) {
    setEffects({ [name]: isOn });
    // The switch has to be on before anything can go off.
    if (isOn && buzzerRef.current?.offsetParent)
      requestAnimationFrame(() => pressRef.current?.show(name, buzzerRef.current));
  }

  function pressPreview() {
    playSound('press');
    pressRef.current?.strike(buzzerRef.current);
  }

  /** A changed look is no longer the ready-made one it started from. */
  function setColors(fields) {
    const isPreset = THEME_PRESETS.some(({ name }) => name === theme.name);
    patch({ name: isPreset ? OWN_NAME : theme.name, colors: { ...colors, ...fields } });
  }

  function setMainColour(key, value) {
    if (key !== 'bgVoid') {
      const quiet = key === 'textPrimary' && {
        textMuted: readableOn(mix(value, colors.bgVoid, 0.32), colors.bgPanel),
      };
      setColors({ [key]: value, ...quiet });
      return;
    }
    // A new background brings its own panels and lines, and keeps the text readable.
    const shades = shadesOf(value);
    const wasReadable = contrast(colors.textPrimary, shades.bgRaised) >= 4.5;
    const textPrimary = wasReadable
      ? colors.textPrimary
      : readableOn(colors.textPrimary, shades.bgRaised, 7);
    setColors({
      bgVoid: value,
      ...shades,
      textPrimary,
      textMuted: readableOn(mix(textPrimary, value, 0.32), shades.bgPanel),
    });
  }

  return (
    <Modal title="Theme" onClose={onClose} width={1240} className="is-tall">
      <div className="theme-dialog">
        <div className="theme-settings">
          <Section title="Start from a look">
            <div className="look-grid">
              {THEME_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  className="look"
                  aria-pressed={theme.name === preset.name}
                  onClick={() => setTheme(applyPreset(theme, preset))}
                  style={themeToCssVars({ ...preset, fonts: theme.fonts, radius: theme.radius })}
                >
                  <Slide item={SAMPLE} number={1} />
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Colours">
            <div className="colour-grid">
              {MAIN_COLOURS.map(([key, label]) => (
                <Colour
                  key={key}
                  label={label}
                  value={colors[key]}
                  onChange={(value) => setMainColour(key, value)}
                />
              ))}
            </div>
            {problems.map(({ key, message, fix }) => (
              <p key={key} className="theme-warning" role="status">
                {message}
                <Button onClick={() => setColors(fix)}>Fix it</Button>
              </p>
            ))}
            <details className="more">
              <summary>All colours</summary>
              <div className="colour-grid">
                {OTHER_COLOURS.map(([key, label]) => (
                  <Colour
                    key={key}
                    label={label}
                    value={colors[key]}
                    onChange={(value) => setColors({ [key]: value })}
                  />
                ))}
              </div>
            </details>
          </Section>

          <Section title="Letters">
            <div className="choice-row">
              {FONT_SETS.map(({ label, display, body, mono }) => (
                <button
                  key={label}
                  type="button"
                  className="choice font-choice"
                  aria-pressed={theme.fonts.display === display && theme.fonts.body === body}
                  onClick={() => patch({ fonts: { display, body, mono } })}
                >
                  <strong style={{ fontFamily: display }}>{label}</strong>
                  <span style={{ fontFamily: body }}>Who said it first?</span>
                </button>
              ))}
            </div>
          </Section>

          <Section
            title="Effects"
            action={
              <Button
                variant="ghost"
                onClick={() =>
                  setEffects(Object.fromEntries(SHOW_EFFECTS.map(([name]) => [name, !areAllOn])))
                }
              >
                {areAllOn ? 'Turn all off' : 'Turn all on'}
              </Button>
            }
          >
            <div className="switch-grid">
              {SHOW_EFFECTS.map(([name, label]) => {
                const Icon = EFFECT_ICONS[name];
                return (
                  <label key={name} className="switch">
                    <Icon size={20} aria-hidden="true" />
                    {label}
                    <input
                      type="checkbox"
                      role="switch"
                      checked={effects[name]}
                      onChange={({ target }) => switchEffect(name, target.checked)}
                    />
                  </label>
                );
              })}
            </div>
            {effects.motion === 'calm' && (
              <p className="label">Movement is set to Calm, so none of these show now.</p>
            )}
          </Section>

          <Section title="Shape and movement">
            <label className="theme-range">
              <span className="label">Corners</span>
              <input
                type="range"
                min={0}
                max={28}
                value={parseInt(theme.radius, 10) || 0}
                onChange={(event) => patch({ radius: `${event.target.value}px` })}
              />
            </label>
            {EFFECTS.map(([key, label]) => (
              <div key={key} role="group" aria-label={label}>
                <span className="label">{label}</span>
                <div className="choice-row">
                  {EFFECT_OPTIONS[key].map(([value, name]) => (
                    <button
                      key={value}
                      type="button"
                      className="choice"
                      aria-pressed={effects[key] === value}
                      onClick={() => setEffects({ [key]: value })}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </Section>

          <Section title="Picture and sound">
            <FileOrLink
              label="Background picture"
              hint="Behind the teams on the big screen, and behind the working pages."
              accept="image/*"
              value={theme.backgroundImage}
              onChange={(backgroundImage) => patch({ backgroundImage })}
            />
            <FileOrLink
              label="Buzzer sound"
              hint="Played on the big screen when a team buzzes."
              accept="audio/*"
              value={theme.buzzerSoundDataUrl}
              onChange={(buzzerSoundDataUrl) => patch({ buzzerSoundDataUrl })}
            >
              <Button
                variant="ghost"
                icon={Play}
                onClick={() => playBuzz(theme.buzzerSoundDataUrl)}
              >
                Listen
              </Button>
            </FileOrLink>
          </Section>

          <ShareTheme theme={theme} setTheme={setTheme} />
        </div>

        <aside className="theme-preview" aria-label="Preview">
          <div key={effects.entrance} className="question-enter">
            <Slide item={SAMPLE} number={1} />
          </div>
          <div className="theme-preview-row">
            <Buzzer
              ref={buzzerRef}
              type="button"
              state="ready"
              text="Try it"
              aria-label="Try the effects"
              style={{ '--size': '118px' }}
              onClick={pressPreview}
            />
            <ul className="theme-preview-scores">
              <li>
                <strong>Team 1</strong> <span>40</span>
              </li>
              <li className="is-right">
                <strong>Team 2</strong> <span>30</span>
              </li>
            </ul>
          </div>
          <Button icon={Undo2} disabled={!changed} onClick={() => setTheme(before)}>
            Undo changes
          </Button>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </aside>
        <PressEffects effectsRef={pressRef} />
      </div>
    </Modal>
  );
}

function Section({ title, action, children }) {
  return (
    <section>
      <header>
        <h3>{title}</h3>
        {action}
      </header>
      {children}
    </section>
  );
}

function Colour({ label, value, onChange }) {
  return (
    <label className="colour">
      <input type="color" value={value} onChange={(event) => onChange(event.target.value)} />
      {label}
    </label>
  );
}

function FileOrLink({ label, hint, accept, value, onChange, children }) {
  const inputRef = useRef(null);
  const link = /^https?:\/\//i.test(value || '') ? value : '';
  return (
    <div className="file-or-link">
      <span className="label">
        {label}. {hint}
      </span>
      <div className="row gap-sm wrap">
        <Button icon={Upload} onClick={() => inputRef.current?.click()}>
          {value ? 'Change' : 'Choose a file'}
        </Button>
        <input
          className="input"
          type="url"
          aria-label={`${label}: web link`}
          placeholder="Or paste a web link"
          value={link}
          onChange={(event) => onChange(event.target.value.trim())}
        />
        {children}
        {value && (
          <Button
            variant="ghost"
            className="btn-icon"
            onClick={() => onChange('')}
            aria-label={`Remove ${label.toLowerCase()}`}
          >
            <X size={18} aria-hidden="true" />
          </Button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onChange(await readFileAsDataUrl(file));
        }}
      />
    </div>
  );
}

function aiPrompt() {
  const { name: _name, buzzerSoundDataUrl: _sound, ...shape } = THEME_PRESETS[0];
  return `Make a colour theme for a quiz show about: WRITE YOUR TOPIC HERE

Answer with only a JSON object in exactly this shape:

${JSON.stringify({ name: 'Theme name', ...shape }, null, 2)}

Colours must be #RRGGBB. Use a dark background, text that is easy to read on it, and one strong main colour (accentPrimary). bgPanel, bgRaised and border are lighter steps of bgVoid. accentSuccess means a right answer. Leave backgroundImage empty. The effects from fire to shake are true or false: switch off what does not suit the topic.`;
}

/** Saving, opening and describing a theme. Kept closed: most people never need it. */
function ShareTheme({ theme, setTheme }) {
  const fileRef = useRef(null);
  const [pasted, setPasted] = useState('');
  const [note, setNote] = useState('');

  function use(imported) {
    setTheme(mergeTheme(imported));
    setPasted('');
    setNote('Theme opened.');
  }

  return (
    <details className="more">
      <summary>Save, open, or make one with AI</summary>
      <div className="stack gap-md">
        <label>
          <span className="label">Name</span>
          <input
            className="input"
            value={theme.name}
            onChange={(event) => setTheme({ ...theme, name: event.target.value })}
          />
        </label>
        <div className="row gap-sm wrap">
          <Button icon={Download} onClick={() => downloadThemeJson(theme)}>
            Save as a file
          </Button>
          <Button icon={Upload} onClick={() => fileRef.current?.click()}>
            Open a file
          </Button>
          <Button
            icon={Copy}
            onClick={() =>
              navigator.clipboard.writeText(aiPrompt()).then(
                () => setNote('Copied. Paste it into any AI chat, then paste its answer below.'),
                () => setNote('This browser did not allow copying.'),
              )
            }
          >
            Copy a request for AI
          </Button>
        </div>
        <textarea
          className="textarea mono"
          rows={3}
          aria-label="Theme text"
          placeholder="Paste a theme here"
          value={pasted}
          onChange={(event) => setPasted(event.target.value)}
        />
        <div className="row gap-sm wrap">
          <Button
            disabled={!pasted.trim()}
            onClick={() => {
              try {
                // An AI often wraps its answer in words or a code block.
                use(JSON.parse(pasted.slice(pasted.indexOf('{'), pasted.lastIndexOf('}') + 1)));
              } catch {
                setNote('That is not a complete theme. Copy the whole answer, from { to }.');
              }
            }}
          >
            Use it
          </Button>
          <span role="status">{note}</span>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) readThemeFile(file).then(use, (error) => setNote(error.message));
          }}
        />
      </div>
    </details>
  );
}
