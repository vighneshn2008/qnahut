/** Small changes to the list of questions and slides, shared by setup and the desk. */

export function insertItem(items, item, index = items.length) {
  return [...items.slice(0, index), item, ...items.slice(index)];
}

/** Moves one item so that it ends up at `to`. */
export function moveItem(items, id, to) {
  const from = items.findIndex((item) => item.id === id);
  const target = Math.max(0, Math.min(to, items.length - 1));
  if (from < 0 || from === target) return items;
  const rest = items.filter((item) => item.id !== id);
  return insertItem(rest, items[from], target);
}

/** The round a new item at `index` belongs to: a round title starts the next one. */
export function roundAt(items, index) {
  const before = items.slice(0, index);
  const last = before.findLastIndex((item) => !item.isSlide);
  const question = before[last];
  const newRound = before.slice(last + 1).some((item) => item.type === 'round-header');
  if (!question) return { round: 1, roundName: '' };
  if (newRound) return { round: question.round + 1, roundName: '' };
  return { round: question.round, roundName: question.roundName };
}
