/** Just enough colour maths to build a readable palette. Colours are #rrggbb. */

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

export const isHex = (value) => /^#[0-9a-f]{6}$/i.test(value);

function toRgb(hex) {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
}

function toHex(rgb) {
  const part = (value) =>
    Math.round(clamp(value) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${rgb.map(part).join('')}`.toUpperCase();
}

/** `amount` of `b` in `a`: 0 is all `a`, 1 is all `b`. */
export function mix(a, b, amount) {
  const [from, to] = [toRgb(a), toRgb(b)];
  return toHex(from.map((value, i) => value + (to[i] - value) * amount));
}

/** Hue 0 to 360, saturation and lightness 0 to 1. */
export function toHsl(hex) {
  const [r, g, b] = toRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const range = max - min;
  const l = (max + min) / 2;
  if (range === 0) return [0, 0, l];
  const s = range / (1 - Math.abs(2 * l - 1));
  let h = (r - g) / range + 4;
  if (max === r) h = (g - b) / range + 6;
  else if (max === g) h = (b - r) / range + 2;
  return [(h * 60) % 360, s, l];
}

export function fromHsl(h, s, l) {
  const a = clamp(s) * Math.min(clamp(l), 1 - clamp(l));
  const part = (n) => {
    const k = (n + (((h % 360) + 360) % 360) / 30) % 12;
    return clamp(l) - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return toHex([part(0), part(8), part(4)]);
}

function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((value) =>
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 1 is invisible, 21 is black on white. Text wants 4.5 or more. */
export function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** The nearest colour of the same hue that can be read on `background`. */
export function readableOn(colour, background, wanted = 4.5) {
  const [h, s, l] = toHsl(colour);
  const step = luminance(background) < 0.18 ? 0.02 : -0.02;
  for (let i = 0; i <= 50; i += 1) {
    const candidate = fromHsl(h, s, l + step * i);
    if (contrast(candidate, background) >= wanted) return i === 0 ? colour : candidate;
  }
  return step > 0 ? '#FFFFFF' : '#000000';
}

/** Panels, cards and lines that belong to one background colour. */
export function shadesOf(background) {
  const [h, s, l] = toHsl(background);
  if (l > 0.5) {
    return {
      bgPanel: fromHsl(h, s, l + (1 - l) * 0.6),
      bgRaised: fromHsl(h, s, l - 0.07),
      border: fromHsl(h, s * 0.8, l - 0.2),
    };
  }
  // Yellow and green look far brighter than blue, so they get smaller steps.
  let step = 0.15;
  while (step > 0.02 && contrast(fromHsl(h, s * 0.92, l + step), '#FFFFFF') < 7) step -= 0.01;
  return {
    bgPanel: fromHsl(h, s * 0.98, l + step * 0.47),
    bgRaised: fromHsl(h, s * 0.92, l + step),
    border: fromHsl(h, s * 0.75, l + step * 1.75),
  };
}

/** Which pairs of theme colours are too close to read, each with its repair. */
export function readingProblems(colors) {
  const pairs = [
    ['textPrimary', 'bgRaised', 4.5, 'The text is hard to read on its background.'],
    ['textMuted', 'bgPanel', 4.5, 'The quiet text is hard to read on its background.'],
    ['accentPrimary', 'bgVoid', 4.5, 'The main colour is too close to the background.'],
  ];
  return pairs
    .filter(([front, back, wanted]) => contrast(colors[front], colors[back]) < wanted)
    .map(([key, back, wanted, message]) => ({
      key,
      message,
      fix: { [key]: readableOn(colors[key], colors[back], wanted) },
    }));
}

/** A new palette that works: a dark background and two colours that suit it. */
export function surprisePalette(random = Math.random) {
  const hue = random() * 360;
  const bgVoid = fromHsl(hue, 0.55 + random() * 0.3, 0.09 + random() * 0.04);
  const shades = shadesOf(bgVoid);
  // Opposite or a third of the way round; the second colour sits between them.
  const main = hue + [180, 150, 210, 120][Math.floor(random() * 4)];
  const textPrimary = fromHsl(hue, 0.5, 0.97);
  return {
    bgVoid,
    ...shades,
    textPrimary,
    textMuted: readableOn(mix(textPrimary, bgVoid, 0.32), shades.bgPanel),
    accentPrimary: readableOn(fromHsl(main, 0.95, 0.62), bgVoid, 7),
    accentSecondary: readableOn(fromHsl(main + 70 + random() * 40, 0.85, 0.6), bgVoid, 4.5),
  };
}
