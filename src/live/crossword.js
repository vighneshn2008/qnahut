/** Lays out a crossword by itself: every word has to cross one that is already there. */

const segmenter = new Intl.Segmenter();

/** The squares a word fills: capital letters, without spaces and hyphens. */
export const lettersOf = (word) =>
  [...segmenter.segment(String(word || '').toUpperCase())]
    .map(({ segment }) => segment)
    .filter((letter) => /[\p{L}\p{N}]/u.test(letter));

const at = (row, column) => `${row},${column}`;

/** How many squares the word would share here, or 0 when it can't go here. */
function crossings(board, letters, row, column, down) {
  const square = (i, aside = 0) =>
    down ? at(row + i, column + aside) : at(row + aside, column + i);
  if (board.has(square(-1)) || board.has(square(letters.length))) return 0;
  let shared = 0;
  for (const [i, letter] of letters.entries()) {
    const there = board.get(square(i));
    if (there) {
      if (there.letter !== letter || there.down === down || there.both) return 0;
      shared += 1;
    } else if (board.has(square(i, -1)) || board.has(square(i, 1))) return 0;
  }
  return shared;
}

function put(board, letters, row, column, down) {
  letters.forEach((letter, i) => {
    const key = down ? at(row + i, column) : at(row, column + i);
    board.set(key, board.has(key) ? { letter, both: true } : { letter, down });
  });
}

function edges(placed) {
  const ends = placed.map(({ row, column, letters, down }) => [
    row + (down ? letters.length : 1),
    column + (down ? 1 : letters.length),
  ]);
  const top = Math.min(...placed.map(({ row }) => row));
  const left = Math.min(...placed.map(({ column }) => column));
  return {
    top,
    left,
    rows: Math.max(...ends.map(([row]) => row)) - top,
    columns: Math.max(...ends.map(([, column]) => column)) - left,
  };
}

/** The place that shares the most squares and keeps the puzzle small and wide. */
function bestPlace(board, placed, word) {
  let best = null;
  for (const [key, { letter, both, down: isDown }] of board) {
    if (both) continue;
    const [row, column] = key.split(',').map(Number);
    word.letters.forEach((own, i) => {
      if (own !== letter) return;
      const down = !isDown;
      const place = {
        ...word,
        row: down ? row - i : row,
        column: down ? column : column - i,
        down,
      };
      const shared = crossings(board, word.letters, place.row, place.column, down);
      if (!shared) return;
      const { rows, columns } = edges([...placed, place]);
      const cost = Math.max(rows * 1.4, columns) * 10 + rows + columns - shared * 12;
      if (!best || cost < best.cost) best = { place, cost };
    });
  }
  return best?.place;
}

function build(words, first) {
  const board = new Map();
  const start = { ...first, row: 0, column: 0, down: false };
  const placed = [start];
  put(board, start.letters, 0, 0, false);
  let left = words.filter((word) => word !== first);
  for (let found = true; found && left.length;) {
    found = false;
    for (const word of left) {
      const place = bestPlace(board, placed, word);
      if (!place) continue;
      put(board, place.letters, place.row, place.column, place.down);
      placed.push(place);
      left = left.filter((other) => other !== word);
      found = true;
      break;
    }
  }
  return { placed, left };
}

/**
 * `pairs` is a list of { q: clue, a: word }. The same list always gives the same
 * puzzle, so every screen agrees. `left` has the words that cross nothing.
 */
export function layCrossword(pairs) {
  const words = pairs
    .map(({ q, a }) => ({ clue: q, word: a, letters: lettersOf(a) }))
    .filter(({ letters }) => letters.length > 1)
    .sort((a, b) => b.letters.length - a.letters.length);
  if (!words.length) return { rows: 0, columns: 0, words: [], left: [] };

  let best = null;
  for (const first of words) {
    const { placed, left } = build(words, first);
    const { rows, columns } = edges(placed);
    const cost = left.length * 1000 + Math.max(rows * 1.4, columns);
    if (!best || cost < best.cost) best = { placed, left, cost };
  }

  const { top, left, rows, columns } = edges(best.placed);
  const moved = best.placed
    .map((word) => ({ ...word, row: word.row - top, column: word.column - left }))
    .sort((a, b) => a.row - b.row || a.column - b.column || a.down - b.down);
  const starts = [...new Set(moved.map(({ row, column }) => at(row, column)))];
  return {
    rows,
    columns,
    words: moved.map((word) => ({
      ...word,
      number: starts.indexOf(at(word.row, word.column)) + 1,
    })),
    left: best.left.map(({ word }) => word),
  };
}
