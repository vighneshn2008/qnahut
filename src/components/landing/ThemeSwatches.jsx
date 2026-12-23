import { THEME_PRESETS } from '../../data/defaultTheme.js';
import { applyPreset } from '../../utils/theme.js';

/** One button per ready-made theme. */
export default function ThemeSwatches({ theme, setTheme }) {
  return (
    <div className="landing-swatches" role="group" aria-label="Themes">
      {THEME_PRESETS.map((preset) => (
        <button
          key={preset.name}
          type="button"
          aria-pressed={theme.name === preset.name}
          onClick={() => setTheme(applyPreset(theme, preset))}
          style={{
            '--swatch-ground': preset.colors.bgRaised,
            '--swatch-a': preset.colors.accentPrimary,
            '--swatch-b': preset.colors.accentSecondary,
          }}
        >
          <span aria-hidden="true" />
          {preset.name}
        </button>
      ))}
    </div>
  );
}
