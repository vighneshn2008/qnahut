import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import FontChoices from '../src/components/landing/FontChoices.jsx';
import { mix, readableOn, shadesOf } from '../src/utils/colour.js';
import { themeToCssVars } from '../src/utils/theme.js';
import CodePart from './code/CodePart.jsx';

export const OWN_THEME = 'Your own';

/** The colours to choose. The app works out the other six from them. */
const COLOURS = [
  ['bgVoid', 'background'],
  ['textPrimary', 'text'],
  ['accentPrimary', 'main'],
  ['accentSecondary', 'buzzer'],
];

/** Panels, lines and quiet text are worked out, and all of it stays readable. */
function paletteFrom(colors, key, value) {
  const next = { ...colors, [key]: value.toUpperCase() };
  const shades = shadesOf(next.bgVoid);
  const textPrimary = readableOn(next.textPrimary, shades.bgRaised, 6);
  return {
    ...next,
    ...shades,
    textPrimary,
    textMuted: readableOn(mix(textPrimary, next.bgVoid, 0.32), shades.bgPanel),
    accentPrimary: readableOn(next.accentPrimary, next.bgVoid),
    accentSecondary: readableOn(next.accentSecondary, next.bgVoid, 3),
  };
}

/** One colour in the file: a square that opens a colour picker, and its code to type over. */
function Colour({ name, label, value, onChange }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <div className="json-line">
      <span aria-hidden="true">
        <span className="t-name">&quot;{name}&quot;</span>:{' '}
      </span>
      <input
        type="color"
        value={value}
        aria-label={`Pick: ${label}`}
        onChange={({ target }) => onChange(target.value)}
      />
      <span className="t-text" aria-hidden="true">
        &quot;
      </span>
      <input
        type="text"
        className="t-text"
        value={text}
        maxLength={7}
        spellCheck={false}
        aria-label={`Colour code: ${label}`}
        onBlur={() => setText(value)}
        onChange={({ target }) => {
          setText(target.value);
          if (/^#[\da-f]{6}$/i.test(target.value)) onChange(target.value);
        }}
      />
      <span aria-hidden="true">
        <span className="t-text">&quot;</span>,<span className="t-note"> {label}</span>
      </span>
    </div>
  );
}

const nameOf = (stack) => stack.split(',')[0].replace(/['"]| Variable/g, '');

/** A theme of the visitor's own. Its colours dress the whole page, stage included. */
export default function OwnTheme({ theme, setTheme, font, setFont }) {
  const [isCopied, setCopied] = useState(false);
  const setColors = (colors) => setTheme({ ...theme, name: OWN_THEME, colors });
  const file = {
    name: theme.name,
    colors: theme.colors,
    fonts: { display: font.display, body: font.body, mono: font.mono },
    effects: theme.effects,
  };

  const copy = () =>
    navigator.clipboard.writeText(JSON.stringify(file, null, 2)).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      },
      () => {},
    );

  return (
    <CodePart
      id="own-theme"
      title="Want it in your own colours?"
      text="A theme is one small file. Change a colour here and this whole page follows. Then copy the file and paste it into the app, under Theme."
      guide="guides/themes.html"
      guideName="Read the theme guide"
    >
      <div className="pane">
        <div className="pane-bar">
          <span>theme.json</span>
          <button type="button" className="pane-undo" onClick={copy}>
            {isCopied ? <Check size={15} /> : <Copy size={15} />}
            <span aria-live="polite">{isCopied ? 'Copied' : 'Copy the file'}</span>
          </button>
        </div>
        <div className="json">
          <pre>
            {'{\n  '}
            <span className="t-name">&quot;name&quot;</span>:{' '}
            <span className="t-text">&quot;{theme.name}&quot;</span>
            {',\n  '}
            <span className="t-name">&quot;colors&quot;</span>
            {': {'}
          </pre>
          {COLOURS.map(([key, label]) => (
            <Colour
              key={key}
              name={key}
              label={label}
              value={theme.colors[key]}
              onChange={(value) => setColors(paletteFrom(theme.colors, key, value))}
            />
          ))}
          <pre>
            <span className="t-note">{'    … six more, worked out for you'}</span>
            {'\n  },\n  '}
            <span className="t-name">&quot;fonts&quot;</span>: {'{ '}
            <span className="t-name">&quot;display&quot;</span>:{' '}
            <span className="t-text">&quot;{nameOf(font.display)}&quot;</span>
            {' }'}
          </pre>
          <FontChoices font={font} setFont={setFont} />
          <pre>{'}'}</pre>
        </div>
      </div>
      <div className="pane pane-screen">
        <div className="pane-bar">
          <span>preview</span>
          <span className="pane-live">live</span>
        </div>
        <div
          className="own-look"
          style={{
            ...themeToCssVars(theme),
            '--look-title': font.display,
            '--look-text': font.body,
          }}
          role="img"
          aria-label={`A big screen and a phone in your colours, with the ${font.label} fonts`}
        >
          <div className="look-screen">
            <span>Question 1</span>
            <p>Which city has the Colosseum?</p>
            <i />
          </div>
          <div className="look-phone">
            <p>Team 1</p>
            <span>Press when you know it</span>
            <b>Buzz</b>
          </div>
        </div>
      </div>
    </CodePart>
  );
}
