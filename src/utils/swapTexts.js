/** Copies `value` with some of its texts swapped; untouched parts stay the same objects. */
export function swapTexts(value, swaps) {
  if (typeof value === 'string') return swaps.get(value) ?? value;
  if (!value || typeof value !== 'object') return value;
  let changed = false;
  const entries = Object.entries(value).map(([key, part]) => {
    const next = swapTexts(part, swaps);
    if (next !== part) changed = true;
    return [key, next];
  });
  if (!changed) return value;
  return Array.isArray(value) ? entries.map(([, part]) => part) : Object.fromEntries(entries);
}
