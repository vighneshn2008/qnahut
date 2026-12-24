/** Words on the screens of the set. */

export const FONT = "'Unbounded Variable', 'Arial Black', sans-serif";

/**
 * Sets the biggest type between `most` and `least` in which `text` is no wider than
 * `room`, and gives back the text, shortened if even the smallest is too big.
 */
export function fitText(ctx, text, { weight = 750, most, least = 24, room, font = FONT }) {
  let size = most;
  ctx.font = `${weight} ${size}px ${font}`;
  const width = ctx.measureText(text).width;
  if (width > room) {
    size = Math.max(least, Math.floor((size * room) / width));
    ctx.font = `${weight} ${size}px ${font}`;
  }
  let shown = text;
  while (shown.length > 2 && ctx.measureText(shown).width > room) {
    shown = `${shown.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
  }
  return { text: shown, size };
}

/** One line, or two when the name would be smaller than `least` on one. */
export function nameLines(ctx, name, { weight = 750, least, room, font = FONT }) {
  ctx.font = `${weight} ${least}px ${font}`;
  const spaces = [...name.matchAll(/ /g)].map(({ index }) => index);
  if (!spaces.length || ctx.measureText(name).width <= room) return [name];
  const off = (index) => Math.abs(index - name.length / 2);
  const at = spaces.reduce((best, index) => (off(index) < off(best) ? index : best));
  return [name.slice(0, at), name.slice(at + 1)];
}
