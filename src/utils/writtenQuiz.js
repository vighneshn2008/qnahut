import { FONT_SETS } from '../data/defaultTheme.js';
import { readInputs } from '../live/inputs.js';
import { PRESETS, presetAnswer, startPreset } from '../live/presets.js';
import { readingProblems } from './colour.js';
import { createQuestion, createTeam, ITEM_TYPES, uniqueTeamCode } from './quizFactory.js';
import { mergeTheme } from './theme.js';

/**
 * Quizzes written by hand or by an AI (see data/quizPrompt.js). They name only
 * what matters, so the rest is filled in here, and mistakes fall back to the
 * usual values instead of breaking the night.
 */

const ANSWER_BY = {
  buzz: { buzzer: true },
  type: { requireTextAnswer: true, allowMultipleBuzzes: true },
  talk: { buzzer: false },
  pounce: { pounce: true, buzzer: false, passOn: 'next' },
};

const isNumber = (value) => value !== null && value !== '' && Number.isFinite(Number(value));
const words = (value) => (value === null || value === undefined ? '' : String(value));
const list = (value) => (Array.isArray(value) ? value : []);

/** How this question is answered, as the changes to the quiz's own rules. */
function rulesOf(item) {
  const rules = { ...ANSWER_BY[item.answerBy], ...item.modes };
  if (['next', 'open'].includes(item.afterWrong)) {
    rules.passOn = item.afterWrong;
    // After a pounce, "open" means that the other teams can buzz.
    if (rules.pounce) rules.buzzer = item.afterWrong === 'open';
  }
  for (const key of ['passPoints', 'pounceRight', 'pounceWrong']) {
    if (isNumber(item[key])) rules[key] = Number(item[key]);
  }
  return rules;
}

const clue = (value) =>
  value && typeof value === 'object'
    ? { ...value, text: words(value.text) }
    : { text: words(value) };
const pair = (value) => ({ q: words(value?.q), a: words(value?.a) });

/** How each box of a game's form reads what was written for it. */
const READ = {
  clues: (value) => list(value).map(clue),
  items: (value) => list(value).map(clue),
  pairs: (value) => list(value).map(pair),
  columns: (value) =>
    list(value).map((column) => ({
      name: words(column?.name),
      cells: list(column?.cells).map(pair),
    })),
  topics: (value) =>
    list(value).map((topic) => ({
      ...clue(topic),
      questions: list(topic?.questions).map(pair),
    })),
  drop: (value, usual) => (isNumber(value) ? Number(value) : usual),
  number: (value, usual) => (isNumber(value) ? Number(value) : usual),
  text: (value) => words(value),
  spot: (value, usual) => (isNumber(value?.x) && isNumber(value?.y) ? value : usual),
};

/** What a game was given, in the shape its form expects. */
function gameData(key, given) {
  const { fields, data: blank } = PRESETS[key];
  const data = { ...blank(), ...given };
  for (const field of fields) {
    const read = READ[field.kind];
    if (read) data[field.key] = read(data[field.key], blank()[field.key]);
  }
  return data;
}

function finishItem(item, place) {
  const key = item.game || item.preset;
  const isGame = Object.hasOwn(PRESETS, key || '');
  const type = ITEM_TYPES.includes(item.type) ? item.type : 'text';
  const start = isGame
    ? { ...startPreset(key), data: gameData(key, item.data) }
    : { type, fullscreenMedia: type === 'image-slide' };
  const rules = { ...start.modes, ...rulesOf(item) };
  const given = { ...start, ...place, ...(Object.keys(rules).length && { modes: rules }) };
  for (const field of ['text', 'body', 'answer', 'htmlContent', 'mediaLabel']) {
    if (words(item[field])) given[field] = words(item[field]);
  }
  for (const field of ['timer', 'pointsCorrect', 'pointsWrong', 'pointsPartial']) {
    if (isNumber(item[field])) given[field] = Number(item[field]);
  }
  for (const field of ['allowPartial', 'hideAfterTimer', 'tiebreaker', 'fullscreenMedia']) {
    if (typeof item[field] === 'boolean') given[field] = item[field];
  }
  if (['after-scoring', 'on-timer-end', 'manual'].includes(item.showAnswer)) {
    given.showAnswer = item.showAnswer;
  }
  if (item.imageFit === 'cover') given.imageFit = 'cover';
  if (type === 'html' && !isGame) given.inputs = readInputs(item.inputs);
  if (item.mediaData) given.mediaData = item.mediaData;
  if (isGame) given.answer = presetAnswer({ ...given, answer: given.answer || '' });
  return createQuestion(given);
}

/** Questions saved by QNAHUT have an id and are left alone. */
export function finishQuestions(questions) {
  let place = { round: 1, roundName: '' };
  let rounds = 0;
  return questions.map((item) => {
    if (item.id) return item;
    if (item.type === 'round-header') {
      rounds += 1;
      place = { round: rounds, roundName: words(item.text) };
    }
    return finishItem(item, place);
  });
}

/** Teams may be only names. */
export function finishTeams(teams) {
  const done = [];
  for (const team of teams) {
    const isName = typeof team === 'string';
    if (!isName && (!team || typeof team !== 'object')) continue;
    if (!isName && team.id && team.code) done.push(team);
    else {
      const name = words(isName ? team : team.name) || `Team ${done.length + 1}`;
      done.push({ ...createTeam(name, uniqueTeamCode(done)), ...(!isName && team), name });
    }
  }
  return done;
}

/** Knows fonts by name, and repairs colours that would be hard to read. */
export function finishTheme(theme) {
  if (!theme || typeof theme !== 'object') return theme;
  const { font, ...rest } = theme;
  const set = FONT_SETS.find(({ label }) => label.toLowerCase() === words(font).toLowerCase());
  const { label: _label, ...fonts } = set || {};
  const merged = mergeTheme({ ...rest, ...(set && { fonts }) });
  const fixes = readingProblems(merged.colors).map(({ fix }) => fix);
  return { ...merged, colors: Object.assign({ ...merged.colors }, ...fixes) };
}

/** The quiz inside an AI's answer, which often has words or a code block around it. */
export function quizInText(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0) throw new Error('There is no quiz in that text. Copy the AI’s whole answer.');
  let found;
  try {
    found = JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new Error(
      'That quiz is cut off or has a mistake in it. Ask the AI: “Check the JSON and send all of it again.”',
    );
  }
  // Some answers leave out the outer layer.
  const whole = found.quiz ? found : { quiz: found, theme: found.theme };
  if (!list(whole.quiz.questions).length) throw new Error('That text has no questions in it.');
  return whole;
}
