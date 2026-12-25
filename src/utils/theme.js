import { inkOn, isHex, readableOn } from './colour.js';
import { orList } from './format.js';
import {
  DEFAULT_EFFECTS,
  DEFAULT_THEME,
  EFFECT_OPTIONS,
  SHOW_EFFECTS,
} from '../data/defaultTheme.js';

/** Saved themes may still carry what the default look used to be called. */
const OLD_DEFAULT_NAMES = ['Studio Blue', 'Midnight Gold'];

/** Lamps with a colour of their own. All of them always shine in the same one. */
const LAMPS = { cool: '#bcd8ff', gold: '#ffb53a', orange: '#ff8b2b' };

/** The colour of the lamps over the stage, or nothing for warm white, as real ones have. */
export function lampColour({ accentPrimary, accentSecondary }, lights) {
  return { ...LAMPS, theme: accentPrimary, second: accentSecondary }[lights];
}

/** Confetti in shades of one colour. Any other choice takes the theme's. */
const PAPER = {
  gold: ['#ffd45c', '#e2a11f', '#fff3c9', '#f5bd3a'],
  silver: ['#ffffff', '#b9c3d6', '#8f9bb3', '#e6ebf4'],
  snow: ['#ffffff', '#eef6ff', '#d6e8ff'],
  red: ['#ff4b33', '#d92a1c', '#ff7a4d', '#ffd9cc'],
  blue: ['#2f8dff', '#1b5fe0', '#7cc0ff', '#d9ecff'],
};

export function paperColours({ accentPrimary, accentSecondary, textPrimary }, { paper }) {
  return PAPER[paper] || [accentPrimary, textPrimary, accentPrimary, accentSecondary];
}

/** How much goes off and how far it shakes, and how long the pages take for a movement. */
const MOVEMENT = {
  calm: [0, 1],
  gentle: [0.25, 1.5],
  medium: [0.5, 1.25],
  full: [1, 1],
  lively: [1.35, 0.85],
  wild: [1.8, 0.7],
};
export const energyOf = ({ motion }) => (MOVEMENT[motion] || MOVEMENT.full)[0];

/** How strongly things shine, where 1 is usual. */
export const glowOf = ({ glow = DEFAULT_EFFECTS.glow } = {}) => glow / DEFAULT_EFFECTS.glow;

/** All choices as an AI has to write them. */
export const effectWords = () =>
  Object.entries(EFFECT_OPTIONS)
    .map(([key, options]) => `"${key}" is ${orList(options.map(([value]) => value))}.`)
    .join(' ');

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

/**
 * A ready-made look brings its colours, its stage and its shapes. How much happens and what
 * can be heard stays as it was: that is about the room, not about the look.
 */
export function applyPreset(theme, preset) {
  const effects = { ...preset.effects };
  for (const name of ['motion', 'sounds', ...SHOW_EFFECTS.map(([effect]) => effect)])
    effects[name] = theme.effects[name];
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
    '--pace': (MOVEMENT[theme.effects.motion] || MOVEMENT.full)[1],
    '--font-display': theme.fonts.display,
    '--font-body': theme.fonts.body,
    '--font-mono': theme.fonts.mono,
    '--theme-background-image': theme.backgroundImage ? `url("${theme.backgroundImage}")` : 'none',
  };
  Object.entries(theme.colors).forEach(([key, value]) => {
    const cssKey = `--color-${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`;
    vars[cssKey] = value;
  });
  const { accentSecondary, bgPanel, bgVoid } = theme.colors;
  vars['--color-on-secondary'] = inkOn(accentSecondary, bgVoid);
  // For words in the second colour, such as Delete: another shade where it is too dark to read.
  vars['--color-secondary-text'] = readableOn(accentSecondary, bgPanel, 4.8);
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
