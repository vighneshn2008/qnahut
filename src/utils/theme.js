import { inkOn, isHex } from './colour.js';
import {
  DEFAULT_EFFECTS,
  DEFAULT_THEME,
  EFFECT_OPTIONS,
  SHOW_EFFECTS,
} from '../data/defaultTheme.js';

/** Saved themes may still carry what the default look used to be called. */
const OLD_DEFAULT_NAMES = ['Studio Blue', 'Midnight Gold'];

/** Keeps only known effect choices; anything else falls back to the default. */
function mergeEffects(effects) {
  const merged = { ...DEFAULT_EFFECTS };
  for (const [key, options] of Object.entries(EFFECT_OPTIONS)) {
    if (options.some(([value]) => value === effects?.[key])) merged[key] = effects[key];
  }
  for (const [name] of SHOW_EFFECTS) {
    if (typeof effects?.[name] === 'boolean') merged[name] = effects[name];
  }
  const glow = Number(effects?.glow);
  if (Number.isFinite(glow)) merged.glow = Math.min(100, Math.max(0, glow));
  return merged;
}

/** Only real colours, so a mistake in a shared theme can't leave a page unreadable. */
function mergeColors(colors) {
  const known = Object.entries(DEFAULT_THEME.colors);
  return Object.fromEntries(
    known.map(([key, fallback]) => [key, isHex(colors?.[key]) ? colors[key] : fallback]),
  );
}

/** A preset changes colours and movement; what is switched off stays off, and so do the rest. */
export function applyPreset(theme, preset) {
  const effects = { ...preset.effects };
  for (const [name] of SHOW_EFFECTS) effects[name] = theme.effects[name];
  return { ...theme, name: preset.name, colors: preset.colors, effects };
}

/** Shallow-merges an imported theme JSON on top of the default theme. */
export function mergeTheme(imported) {
  if (!imported || typeof imported !== 'object') return DEFAULT_THEME;
  return {
    name: OLD_DEFAULT_NAMES.includes(imported.name)
      ? DEFAULT_THEME.name
      : imported.name || DEFAULT_THEME.name,
    colors: mergeColors(imported.colors),
    fonts: { ...DEFAULT_THEME.fonts, ...(imported.fonts || {}) },
    radius: imported.radius || DEFAULT_THEME.radius,
    backgroundImage: imported.backgroundImage || DEFAULT_THEME.backgroundImage,
    buzzerSoundDataUrl: imported.buzzerSoundDataUrl || DEFAULT_THEME.buzzerSoundDataUrl,
    effects: mergeEffects(imported.effects),
  };
}

/** Converts a theme object into a CSS custom-property map for inline styling. */
export function themeToCssVars(theme) {
  const vars = {
    '--radius': theme.radius,
    '--glow': theme.effects.glow / 100,
    '--font-display': theme.fonts.display,
    '--font-body': theme.fonts.body,
    '--font-mono': theme.fonts.mono,
    '--theme-background-image': theme.backgroundImage ? `url("${theme.backgroundImage}")` : 'none',
  };
  Object.entries(theme.colors).forEach(([key, value]) => {
    const cssKey = `--color-${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`;
    vars[cssKey] = value;
  });
  vars['--color-on-secondary'] = inkOn(theme.colors.accentSecondary, theme.colors.bgVoid);
  // What the browser draws itself, such as an empty tick box, goes with the page.
  vars['--scheme'] = inkOn(theme.colors.bgVoid, '#000000') === '#FFFFFF' ? 'dark' : 'light';
  return vars;
}

export function downloadThemeJson(theme) {
  const blob = new Blob([JSON.stringify(theme, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(theme.name || 'qnahut-theme').toLowerCase().replace(/\s+/g, '-')}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function readThemeFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(JSON.parse(reader.result));
      } catch {
        reject(new Error('That file is not valid JSON.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsText(file);
  });
}
