import { FONT_SETS } from '../../data/defaultTheme.js';

/** One button per pair of fonts, each written in its own. */
export default function FontChoices({ font, setFont }) {
  return (
    <div className="landing-fonts" role="group" aria-label="Fonts">
      {FONT_SETS.map((set) => (
        <button
          key={set.label}
          type="button"
          aria-pressed={set.label === font.label}
          style={{ fontFamily: set.display }}
          onClick={() => setFont(set)}
        >
          {set.label}
        </button>
      ))}
    </div>
  );
}
