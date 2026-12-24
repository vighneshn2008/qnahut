import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createIndiaQuiz, INDIA_THEME } from '../scripts/demo/indiaQuiz.mjs';
import { itemProblem } from '../src/components/builder/itemKinds.js';
import { PRESETS } from '../src/live/presets.js';
import { readingProblems } from '../src/utils/colour.js';
import { importQuizPackage } from '../src/utils/quizPackage.js';
import { ITEM_TYPES, membersOf } from '../src/utils/quizFactory.js';
import { DEFAULT_EFFECTS, EFFECT_OPTIONS } from '../src/data/defaultTheme.js';

const demo = createIndiaQuiz();

test('the demo uses every kind of question, slide and game', () => {
  const types = new Set(demo.questions.map(({ type }) => type));
  assert.deepEqual(
    [...ITEM_TYPES].filter((type) => !types.has(type)),
    [],
  );
  const games = new Set(demo.questions.map(({ preset }) => preset));
  assert.deepEqual(
    Object.keys(PRESETS).filter((key) => !games.has(key)),
    [],
  );
  assert.ok(demo.questions.some(({ tiebreaker }) => tiebreaker));
  for (const mode of ['pounce', 'requireTextAnswer', 'hideQuestionAfterBuzz', 'passOn']) {
    assert.ok(
      demo.questions.some(({ modes }) => modes?.[mode]),
      mode,
    );
  }
  for (const mode of ['buzzer', 'projectorTeams', 'projectorTimer']) {
    assert.ok(
      demo.questions.some(({ modes }) => modes?.[mode] === false),
      mode,
    );
  }
});

test('the demo gives 30 seconds for each question, and its stage is one of its own', () => {
  for (const { isSlide, timer, text } of demo.questions)
    if (!isSlide) assert.equal(timer, 30, text);
  const usual = Object.entries(DEFAULT_EFFECTS).filter(([name]) => name in EFFECT_OPTIONS);
  assert.deepEqual(
    usual.filter(([name, value]) => INDIA_THEME.effects[name] === value).map(([name]) => name),
    // The buzzer stays round.
    ['buzzer', 'motion', 'sounds'],
  );
});

test('every demo question is finished and its theme can be read', () => {
  for (const question of demo.questions) {
    assert.equal(itemProblem(question) || '', '', question.text);
    const ownScoring = ['grid', 'rapid', 'crossword', 'top', 'wheel', 'boxes'].includes(
      question.preset,
    );
    if (!question.isSlide && !ownScoring) assert.ok(question.answer, question.text);
  }
  assert.deepEqual(readingProblems(INDIA_THEME.colors), []);
});

test('players default to a woman and a man, and unknown choices are ignored', () => {
  assert.deepEqual(membersOf({ kind: 'team' }), ['woman', 'man']);
  assert.deepEqual(membersOf({ kind: 'team', members: ['unspecified', 'robot'] }), [
    'unspecified',
    'man',
  ]);
  assert.deepEqual(membersOf({ kind: 'solo', members: ['man', 'woman'] }), ['man']);
});

test('the package that ships is the quiz in scripts/demo', async () => {
  const file = new Blob([readFileSync(new URL('../public/demo.qnahutpkg.zip', import.meta.url))]);
  const { quiz, theme } = await importQuizPackage(file);
  // Run `npm run demo:package` when this fails.
  assert.deepEqual(quiz.questions, demo.questions);
  assert.equal(quiz.logoDataUrl, demo.logoDataUrl);
  assert.deepEqual(theme, INDIA_THEME);
});
