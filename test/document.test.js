import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modesOf } from '../server/buzzer.js';
import { contentMark } from '../src/state/document.js';
import { quizReducer } from '../src/state/quizReducer.js';
import { packQuiz } from '../src/utils/quizPackage.js';
import { createEmptyQuiz, createQuestion } from '../src/utils/quizFactory.js';
import { swapTexts } from '../src/utils/swapTexts.js';

const quiz = () => ({
  ...createEmptyQuiz(),
  name: 'Night',
  questions: [createQuestion({ text: 'One' }), createQuestion({ text: 'Two' })],
});
const act = (state, type, payload) => quizReducer(state, { type, payload, now: 1000 });

test('a new quiz has six teams, each with its own code', () => {
  const { teams } = createEmptyQuiz();
  assert.equal(teams.length, 6);
  assert.equal(new Set(teams.map(({ code }) => code)).size, 6);
});

test('running a quiz is not a change to save, but scores and edits are', () => {
  const start = quiz();
  const mark = contentMark(start);
  let state = act(start, 'NEXT_QUESTION');
  state = act(state, 'SET_CONNECTIONS', [state.teams[0].id]);
  state = act(state, 'SET_PROJECTOR_VIEW', 'leaderboard');
  assert.equal(contentMark(state), mark);
  const scored = act(state, 'SCORE_APPLY', { teamId: state.teams[0].id, delta: 10 });
  assert.notEqual(contentMark(scored), mark);
  assert.equal(contentMark(act(scored, 'SCORE_UNDO')), mark);
  assert.notEqual(contentMark(act(state, 'UPDATE_META', { name: 'Other' })), mark);
});

test('each question keeps its own rules over the ones of the quiz', () => {
  const start = quiz();
  const typed = act(start, 'UPDATE_QUESTION', {
    id: start.questions[1].id,
    patch: { modes: { requireTextAnswer: true, projectorLeaderboard: false } },
  });
  assert.equal(modesOf(typed).requireTextAnswer, false);
  const next = modesOf(act(typed, 'NEXT_QUESTION'));
  assert.deepEqual([next.requireTextAnswer, next.projectorLeaderboard], [true, false]);
  // Quizzes from before kept "hide the scores" for the whole quiz.
  assert.equal(
    modesOf({ ...start, modes: { leaderboard: false, buzzer: true } }).projectorLeaderboard,
    false,
  );
});

test('a saved file never holds the password or its hash', async () => {
  const secret = { ...quiz(), hostPassword: 'sesame', passwordHash: 'scrypt$x', remoteEpoch: 2 };
  const text = await packQuiz(secret, null).file('quiz.json').async('string');
  assert.ok(!/sesame|scrypt|remoteEpoch/.test(text));
});

test('swapping uploads for links leaves everything else as the same objects', () => {
  const start = { a: { picture: 'data:x' }, b: { text: 'same' } };
  const next = swapTexts(start, new Map([['data:x', '/link']]));
  assert.equal(next.a.picture, '/link');
  assert.equal(next.b, start.b);
  assert.equal(swapTexts(start, new Map()), start);
});
