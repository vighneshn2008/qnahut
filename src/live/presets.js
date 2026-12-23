import { exampleTune } from '../utils/exampleTune.js';
import { MORE_GAMES } from './moreGames.js';

/**
 * The ready-made HTML questions: what the setup form asks for, and what an
 * item starts with. Their pages are in ./templates and use the same `qnahut`
 * link as anyone's own HTML (docs/question-types.md).
 *
 * `fields` are drawn by PresetFields; `points` renames the points boxes.
 */

const filled = (list, key = 'text') => (list || []).filter((item) => item[key]?.trim());

const pairs = (text) =>
  text.split('\n').map((line) => {
    const [q, a] = line.split(' = ');
    return { q, a };
  });

const svg = (body) =>
  `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="900" height="600">${body}</svg>`)}`;

export const PRESETS = {
  connect: {
    name: 'Connect',
    about: 'Pictures or words appear one by one. Teams guess what links them.',
    text: 'What connects these?',
    points: { right: 'Points on the first clue' },
    defaults: { pointsCorrect: 40 },
    fields: [
      { key: 'clues', kind: 'clues', label: 'Clues, hardest first', pictures: true, max: 10 },
      { key: 'drop', kind: 'drop' },
    ],
    data: () => ({ clues: [{ text: '' }, { text: '' }, { text: '' }, { text: '' }], drop: 10 }),
    example: () => ({
      answer: 'Planets',
      data: {
        clues: ['A chocolate bar', 'A metal', 'A tennis champion', 'A ringed giant'].map(
          (text) => ({ text }),
        ),
        drop: 10,
      },
    }),
    clean: (data) => ({
      ...data,
      clues: data.clues.filter((clue) => clue.image || clue.text?.trim()),
    }),
    problem: (data, answer) => {
      if (data.clues.length < 2) return 'Add at least two clues.';
      return answer.trim() ? '' : 'Write the answer.';
    },
  },

  whoami: {
    name: 'Who am I?',
    about: 'Clues about a person, place or thing, from hard to easy.',
    text: 'Who am I?',
    points: { right: 'Points on the first clue' },
    defaults: { pointsCorrect: 40 },
    fields: [
      { key: 'clues', kind: 'clues', label: 'Clues, hardest first', max: 8 },
      { key: 'drop', kind: 'drop' },
    ],
    data: () => ({ clues: [{ text: '' }, { text: '' }, { text: '' }], drop: 10 }),
    example: () => ({
      answer: 'Leonardo da Vinci',
      data: {
        clues: [
          'I wrote my notes backwards',
          'I drew flying machines 400 years before the first plane',
          'I was born near Florence in 1452',
          'I painted the Mona Lisa',
        ].map((text) => ({ text })),
        drop: 10,
      },
    }),
    clean: (data) => ({ ...data, clues: filled(data.clues) }),
    problem: (data, answer) => {
      if (data.clues.length < 2) return 'Add at least two clues.';
      return answer.trim() ? '' : 'Write the answer.';
    },
  },

  blur: {
    name: 'Blurred picture',
    about: 'A picture gets clearer in five looks. Early guesses are worth more.',
    text: 'What is this?',
    points: { right: 'Points on the first look' },
    defaults: { pointsCorrect: 50 },
    fields: [
      { key: 'image', kind: 'picture', label: 'Picture' },
      { key: 'drop', kind: 'drop' },
    ],
    data: () => ({ image: null, drop: 10 }),
    example: () => ({
      answer: 'A sailing boat',
      data: {
        image: svg(
          '<path fill="#8fd3ff" d="M0 0h300v200H0z"/><circle cx="238" cy="46" r="24" fill="#ffd23f"/><path fill="#1c6fd1" d="M0 138h300v62H0z"/><path fill="#fff" d="M146 28v96H78z"/><path fill="#ff4a3d" d="M154 44v80h54z"/><path fill="#6b3a1e" d="M146 20h8v116h-8z"/><path fill="#7a4423" d="M66 132h164l-24 32H90z"/>',
        ),
        drop: 10,
      },
    }),
    clean: (data) => data,
    problem: (data, answer) => {
      if (!data.image) return 'Add a picture.';
      return answer.trim() ? '' : 'Write the answer.';
    },
  },

  sound: {
    name: 'Guess the sound',
    about: 'A clip plays on the big screen: 3 seconds, then 7, then 15, then all of it.',
    text: 'What is this sound?',
    points: { right: 'Points on the first clip' },
    defaults: { pointsCorrect: 40 },
    fields: [
      { key: 'audio', kind: 'sound', label: 'Sound' },
      { key: 'drop', kind: 'drop' },
    ],
    data: () => ({ audio: null, drop: 10 }),
    example: () => ({
      answer: 'Twinkle, Twinkle, Little Star',
      data: { audio: exampleTune(), drop: 10 },
    }),
    clean: (data) => data,
    problem: (data, answer) => {
      if (!data.audio) return 'Add a sound.';
      return answer.trim() ? '' : 'Write the answer.';
    },
  },

  order: {
    name: 'Put in order',
    about: 'The items are shown mixed up. Show answer slides them into place.',
    text: 'Put these in order',
    defaults: {},
    ownAnswer: true,
    fields: [{ key: 'items', kind: 'items', label: 'Items, in the right order', max: 8 }],
    data: () => ({ items: [{ text: '' }, { text: '' }, { text: '' }, { text: '' }] }),
    example: () => ({
      text: 'Oldest first: when were these invented?',
      data: {
        items: ['The wheel', 'Paper', 'The printing press', 'The telephone', 'The internet'].map(
          (text) => ({ text }),
        ),
      },
    }),
    clean: (data) => ({ ...data, items: filled(data.items) }),
    problem: (data) => (data.items.length < 3 ? 'Add at least three items.' : ''),
    answer: (data) => data.items.map(({ text }) => text).join(', '),
  },

  rapid: {
    name: 'Rapid fire',
    about: 'One team against the clock. Add one of these for each team.',
    text: 'Rapid fire',
    points: { right: 'Points for each right answer' },
    defaults: { timer: 60, pointsWrong: 0 },
    ownAnswer: true,
    fields: [{ key: 'items', kind: 'pairs', label: 'Questions', max: 40 }],
    data: () => ({ items: Array.from({ length: 5 }, () => ({ q: '', a: '' })) }),
    example: () => ({
      data: {
        items: pairs(`Capital of Japan? = Tokyo
7 times 8? = 56
Largest ocean? = Pacific
Colour of a ruby? = Red
How many legs does an ant have? = 6
Who wrote Hamlet? = Shakespeare
Frozen water is called? = Ice
Opposite of ancient? = Modern`),
      },
    }),
    clean: (data) => ({ ...data, items: filled(data.items, 'q') }),
    problem: (data) => (data.items.length < 2 ? 'Add at least two questions.' : ''),
    answer: () => '',
  },

  grid: {
    name: 'Question grid',
    about: 'Teams pick a topic and a number. Bigger numbers are harder.',
    text: 'Question grid',
    points: { right: 'Points in the first row' },
    defaults: {},
    ownAnswer: true,
    fields: [{ key: 'columns', kind: 'columns' }],
    data: () => ({
      columns: Array.from({ length: 3 }, () => ({
        name: '',
        cells: Array.from({ length: 3 }, () => ({ q: '', a: '' })),
      })),
    }),
    example: () => ({
      data: {
        columns: [
          [
            'Space',
            'Which planet is red? = Mars\nWhat does the Moon orbit? = Earth\nHow long does sunlight take to reach us? = About 8 minutes',
          ],
          [
            'Animals',
            'Largest land animal? = Elephant\nWhich bird can fly backwards? = Hummingbird\nHow many hearts does an octopus have? = Three',
          ],
          [
            'Food',
            'What is guacamole made from? = Avocado\nWhich country invented sushi? = Japan\nWhich spice costs the most? = Saffron',
          ],
          [
            'Sport',
            'Players in a football team? = 11\nHow many Olympic rings? = Five\nWhere did the marathon begin? = Greece',
          ],
        ].map(([name, text]) => ({ name, cells: pairs(text) })),
      },
    }),
    clean: (data) => ({
      columns: data.columns.filter(({ name, cells }) => name.trim() || filled(cells, 'q').length),
    }),
    problem: (data) => {
      if (data.columns.length < 2) return 'Fill in at least two topics.';
      if (data.columns.some(({ name }) => !name.trim())) return 'Every topic needs a name.';
      if (data.columns.some(({ cells }) => !filled(cells, 'q').length))
        return 'Every topic needs at least one question.';
      return '';
    },
    answer: () => '',
  },

  ...MORE_GAMES,
};

/** The parts of a question to change when `key` is chosen. */
export function startPreset(key) {
  const preset = PRESETS[key];
  return {
    type: 'html',
    isSlide: false,
    preset: key,
    data: preset.data(),
    htmlContent: '',
    text: preset.text,
    answer: '',
    allowPartial: false,
    pointsCorrect: 10,
    pointsWrong: -5,
    ...preset.defaults,
  };
}

/** Why this can't be saved yet, or an empty string when it can. */
export function presetProblem({ preset: key, data, answer }) {
  const preset = PRESETS[key];
  if (!preset) return 'This question type is not known to this version.';
  return preset.problem(preset.clean(data), answer || '');
}

/** The answer the desk shows, for games that work it out from what was filled in. */
export function presetAnswer({ preset: key, data, answer }) {
  const preset = PRESETS[key];
  return preset?.answer ? preset.answer(preset.clean(data)) : answer;
}
