import { layCrossword, lettersOf } from './crossword.js';

/** More ready-made games, in the same shape as those in ./presets.js. */

const texts = (...list) => list.map((text) => ({ text }));
const pairsOf = (...list) => list.map(([q, a]) => ({ q, a }));
const written = (list) => (list || []).filter((item) => item.image || item.text?.trim());
const fullPairs = (list) => (list || []).filter(({ q, a }) => q?.trim() && String(a).trim());
const blankPairs = (count) => Array.from({ length: count }, () => ({ q: '', a: '' }));
const needsAnswer = (answer) => (answer.trim() ? '' : 'Write the answer.');

const picture = (body) =>
  `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="1200" height="800">${body}</svg>`)}`;
const LIGHTHOUSE =
  '<path fill="#9bd7f5" d="M0 0h300v200H0z"/><circle cx="52" cy="42" r="20" fill="#ffd23f"/><path fill="#1c6fd1" d="M0 150h300v50H0z"/><path fill="#5b8c3a" d="M150 160q60-40 150-18v58H150z"/><path fill="#fff" d="M206 62h28l8 86h-44z"/><path fill="#e23b3b" d="M204 84h32l2 20h-36zM200 122h40l2 20h-44z"/><path fill="#2b2f3a" d="M202 54h36v9h-36z"/><path fill="#ffe27a" d="M209 36h22v18h-22z"/><path fill="#e23b3b" d="M204 36l16-16 16 16z"/>';

export const MORE_GAMES = {
  choice: {
    name: 'Multiple choice',
    about: 'A, B, C, D. Show answer turns the right one green.',
    text: 'Which one is right?',
    ownAnswer: true,
    fields: [{ key: 'items', kind: 'items', label: 'Choices, the right one first', max: 6 }],
    data: () => ({ items: texts('', '', '', '') }),
    example: () => ({
      text: 'Which planet spins on its side?',
      data: { items: texts('Uranus', 'Mars', 'Venus', 'Jupiter') },
    }),
    clean: (data) => ({ ...data, items: written(data.items) }),
    problem: (data) => (data.items.length < 2 ? 'Add at least two choices.' : ''),
    answer: (data) => data.items[0]?.text || '',
  },

  crossword: {
    name: 'Crossword',
    about: 'Write words and clues. The puzzle builds itself.',
    text: 'Crossword',
    points: { right: 'Points for each word' },
    ownAnswer: true,
    fields: [
      {
        key: 'words',
        kind: 'pairs',
        label: 'Clues and words',
        left: 'Clue',
        right: 'Word',
        add: 'Add word',
        max: 12,
      },
    ],
    data: () => ({ words: blankPairs(5) }),
    example: () => ({
      data: {
        words: pairsOf(
          ['Our nearest star', 'Sun'],
          ['The planet with the brightest rings', 'Saturn'],
          ['The planet farthest from our star', 'Neptune'],
          ['You are standing on it', 'Earth'],
          ['It has a tail and visits rarely', 'Comet'],
          ['It goes around a planet', 'Moon'],
        ),
      },
    }),
    clean: (data) => ({ ...data, puzzle: layCrossword(fullPairs(data.words)) }),
    problem: ({ puzzle }) => {
      if (puzzle.words.length + puzzle.left.length < 2) return 'Add at least two words with clues.';
      if (puzzle.left.length)
        return `No place to cross the others: ${puzzle.left.join(', ')}. Change it or add another word.`;
      return '';
    },
    answer: () => '',
  },

  scramble: {
    name: 'Unscramble',
    about: 'Mixed-up letters hop into place. Early answers are worth more.',
    text: 'Unscramble this word',
    points: { right: 'Points at the start' },
    defaults: { pointsCorrect: 50 },
    ownAnswer: true,
    fields: [
      { key: 'word', kind: 'text', label: 'The word', max: 24 },
      { key: 'drop', kind: 'drop' },
    ],
    data: () => ({ word: '', drop: 10 }),
    example: () => ({ text: 'Unscramble this capital city', data: { word: 'Nairobi', drop: 10 } }),
    clean: (data) => ({ ...data, letters: lettersOf(data.word) }),
    problem: ({ letters }) =>
      new Set(letters).size < 3 ? 'Write a word with at least three different letters.' : '',
    answer: ({ word }) => word.trim(),
  },

  match: {
    name: 'Match the pairs',
    about: 'Which number goes with which letter?',
    text: 'Match the pairs',
    ownAnswer: true,
    fields: [
      {
        key: 'items',
        kind: 'pairs',
        label: 'Things that belong together',
        left: 'Left side',
        right: 'Right side',
        add: 'Add pair',
        max: 6,
      },
    ],
    data: () => ({ items: blankPairs(4) }),
    example: () => ({
      text: 'Which country is each dish from?',
      data: {
        items: pairsOf(
          ['Pierogi', 'Poland'],
          ['Kimchi', 'South Korea'],
          ['Paella', 'Spain'],
          ['Ceviche', 'Peru'],
        ),
      },
    }),
    clean: (data) => ({ ...data, items: fullPairs(data.items) }),
    problem: (data) => (data.items.length < 2 ? 'Add at least two pairs.' : ''),
    answer: (data) => data.items.map(({ q, a }) => `${q}: ${a}`).join(', '),
  },

  zoom: {
    name: 'Zoom out',
    about: 'It starts far too close, and moves back a little at a time.',
    text: 'What is this?',
    points: { right: 'Points on the first look' },
    defaults: { pointsCorrect: 50 },
    fields: [
      { key: 'image', kind: 'picture', label: 'Picture' },
      { key: 'spot', kind: 'spot', label: 'Click the place to start from' },
      { key: 'drop', kind: 'drop' },
    ],
    data: () => ({ image: null, spot: { x: 50, y: 50 }, drop: 10 }),
    example: () => ({
      answer: 'A lighthouse',
      data: { image: picture(LIGHTHOUSE), spot: { x: 73, y: 46 }, drop: 10 },
    }),
    clean: (data) => data,
    problem: (data, answer) => (data.image ? needsAnswer(answer) : 'Add a picture.'),
  },

  tiles: {
    name: 'Behind the tiles',
    about: 'Twelve tiles hide a picture and leave one by one.',
    text: 'What is behind the tiles?',
    points: { right: 'Points with one tile gone' },
    defaults: { pointsCorrect: 60 },
    fields: [
      { key: 'image', kind: 'picture', label: 'Picture' },
      { key: 'drop', kind: 'drop' },
    ],
    data: () => ({ image: null, drop: 5 }),
    example: () => ({
      answer: 'A lighthouse',
      data: { image: picture(LIGHTHOUSE), drop: 5 },
    }),
    clean: (data) => data,
    problem: (data, answer) => (data.image ? needsAnswer(answer) : 'Add a picture.'),
  },

  shadow: {
    name: 'Guess the shadow',
    about: 'Only its shape, until you show the answer.',
    text: 'Whose shadow is this?',
    fields: [
      { key: 'emoji', kind: 'text', label: 'An emoji', max: 8 },
      { key: 'image', kind: 'picture', label: 'Or a picture with a see-through background' },
    ],
    data: () => ({ emoji: '', image: null }),
    example: () => ({ answer: 'A kangaroo', data: { emoji: '🦘', image: null } }),
    clean: (data) => data,
    problem: (data, answer) =>
      data.image || data.emoji?.trim() ? needsAnswer(answer) : 'Add an emoji or a picture.',
  },

  memory: {
    name: 'Memory test',
    about: 'Look at everything on the table. Then it is gone, and you ask.',
    text: 'What was on the table?',
    fields: [
      {
        key: 'items',
        kind: 'items',
        label: 'Things on the table: words, emoji or pictures',
        pictures: true,
        max: 15,
      },
    ],
    data: () => ({ items: texts('', '', '', '', '', '') }),
    example: () => ({
      text: 'What was between the sock and the candle?',
      answer: 'The scissors',
      data: { items: texts('🔑', '🍋', '📷', '🧦', '✂️', '🕯️', '🥕', '⏰', '🎲', '🧲') },
    }),
    clean: (data) => ({ ...data, items: written(data.items) }),
    problem: (data, answer) =>
      data.items.length < 3 ? 'Put at least three things on the table.' : needsAnswer(answer),
  },

  film: {
    name: 'Stop the film',
    about: 'A film stops just in time. Show answer plays the rest.',
    text: 'What happens next?',
    fields: [
      { key: 'film', kind: 'film', label: 'Film' },
      { key: 'stopAt', kind: 'number', label: 'Stop after how many seconds', step: 0.1 },
    ],
    data: () => ({ film: null, stopAt: 5 }),
    clean: (data) => data,
    problem: (data, answer) => {
      if (!data.film) return 'Add a film.';
      return data.stopAt > 0 ? needsAnswer(answer) : 'Say when the film stops.';
    },
  },

  top: {
    name: 'Top answers',
    about: 'What did most people say? Turn the answers over as teams find them.',
    text: 'Name something people take to the beach',
    points: { right: 'Points if you give them yourself' },
    defaults: { pointsWrong: 0 },
    ownAnswer: true,
    fields: [
      {
        key: 'items',
        kind: 'pairs',
        label: 'Answers, the best first',
        left: 'Answer',
        right: 'Points',
        add: 'Add answer',
        max: 8,
      },
    ],
    data: () => ({ items: blankPairs(5) }),
    example: () => ({
      text: 'Name something people take to the beach',
      data: {
        items: pairsOf(
          ['A towel', '40'],
          ['Sun cream', '25'],
          ['A book', '15'],
          ['Something to eat', '10'],
          ['A ball', '5'],
        ),
      },
    }),
    clean: (data) => ({ ...data, items: fullPairs(data.items) }),
    problem: (data) => {
      if (data.items.length < 2) return 'Add at least two answers with points.';
      return data.items.some(({ a }) => !Number.isFinite(Number(a)))
        ? 'Points have to be numbers.'
        : '';
    },
    answer: () => '',
  },

  closest: {
    name: 'Closest number',
    about: 'Every team types a number. Show answer puts the closest first.',
    text: 'How many?',
    defaults: {
      pointsWrong: 0,
      modes: { requireTextAnswer: true, allowMultipleBuzzes: true, pounce: false, buzzer: true },
    },
    ownAnswer: true,
    fields: [
      { key: 'number', kind: 'number', label: 'The right number', step: 'any' },
      { key: 'unit', kind: 'text', label: 'Unit, such as metres. You can leave it empty', max: 20 },
    ],
    data: () => ({ number: '', unit: '' }),
    example: () => ({
      text: 'How tall is the Eiffel Tower, in metres?',
      data: { number: 330, unit: 'metres' },
    }),
    clean: (data) => data,
    problem: ({ number }) =>
      number === '' || !Number.isFinite(Number(number)) ? 'Write the right number.' : '',
    answer: ({ number, unit }) => `${number} ${unit || ''}`.trim(),
  },

  wheel: {
    name: 'Spin the wheel',
    about: 'Who goes next? Which topic? The wheel decides, and can ask a question about it.',
    text: 'Who goes next?',
    ownAnswer: true,
    fields: [
      { key: 'items', kind: 'topics', label: 'On the wheel. Leave empty for your teams', max: 12 },
    ],
    data: () => ({ items: texts('', '', '') }),
    example: () => ({
      text: 'Which topic will it be?',
      data: {
        items: [
          ['Space', ['Which planet is red?', 'Mars'], ['What does the Moon orbit?', 'Earth']],
          ['Animals', ['Largest land animal?', 'Elephant'], ['How many legs on a spider?', '8']],
          ['Food', ['What is guacamole made from?', 'Avocado']],
          ['Sport', ['How many Olympic rings are there?', 'Five']],
        ].map(([text, ...pairs]) => ({ text, questions: pairsOf(...pairs) })),
      },
    }),
    clean: (data) => ({
      ...data,
      items: (data.items || [])
        .map((item) => ({
          ...item,
          questions: (item.questions || []).filter(({ q }) => q?.trim()),
        }))
        .filter(({ text, questions }) => text?.trim() || questions.length),
    }),
    problem: (data) => {
      if (data.items.some(({ text }) => !text?.trim())) return 'Every topic needs a name.';
      return data.items.length === 1 ? 'Add one more, or leave it empty.' : '';
    },
    answer: () => '',
  },

  boxes: {
    name: 'Pick a box',
    about: 'Points or a nasty surprise? Teams pick a number to find out.',
    text: 'Pick a box',
    ownAnswer: true,
    fields: [
      {
        key: 'items',
        kind: 'items',
        label: 'What is inside: points such as 20 or -10, or words',
        max: 12,
      },
    ],
    data: () => ({ items: texts('', '', '', '', '', '') }),
    example: () => ({
      data: { items: texts('10', '-10', '20', 'Sing!', '5', '50', '-20', '15') },
    }),
    clean: (data) => ({ ...data, items: written(data.items) }),
    problem: (data) => (data.items.length < 2 ? 'Fill at least two boxes.' : ''),
    answer: () => '',
  },
};
