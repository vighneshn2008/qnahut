import { ArrowRight, Shuffle } from 'lucide-react';
import Button from '../src/components/common/Button.jsx';
import { Rise, RisingTitle } from '../src/components/common/Rise.jsx';
import FontChoices from '../src/components/landing/FontChoices.jsx';
import { mix, readableOn, shadesOf, surprisePalette } from '../src/utils/colour.js';

export const OWN_THEME = 'Your own';

const COLOURS = [
  ['bgVoid', 'Background'],
  ['accentPrimary', 'Main colour'],
  ['accentSecondary', 'Buzzer'],
  ['textPrimary', 'Text'],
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

/** A theme of the visitor's own. Its colours dress the whole page, its fonts the studio and the picture. */
export default function OwnTheme({ theme, setTheme, font, setFont }) {
  const setColors = (colors) => setTheme({ ...theme, name: OWN_THEME, colors });

  return (
    <section className="site-band site-own is-flipped" aria-labelledby="own-theme-title">
      <div
        className="own-look"
        style={{ '--look-title': font.display, '--look-text': font.body }}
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
          <span>Tap when you know it</span>
          <b>Buzz</b>
        </div>
      </div>
      <div>
        <RisingTitle id="own-theme-title">Want it in your own colours?</RisingTitle>
        <Rise turn={2}>
          Make a theme for your school, your office or your pub. The app keeps every colour easy to
          read, and has corners, effects, a background picture and a buzzer sound to change too.
        </Rise>
        <div className="own-colours" role="group" aria-label="Colours">
          {COLOURS.map(([key, label]) => (
            <label key={key}>
              <input
                type="color"
                value={theme.colors[key]}
                onChange={({ target }) => setColors(paletteFrom(theme.colors, key, target.value))}
              />
              {label}
            </label>
          ))}
        </div>
        <FontChoices font={font} setFont={setFont} />
        <Button
          className="btn-big"
          icon={Shuffle}
          onClick={() => setColors({ ...theme.colors, ...surprisePalette() })}
        >
          Surprise me
        </Button>{' '}
        <a className="btn btn-big" href="guides/themes.html">
          Read the theme guide <ArrowRight size={18} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
