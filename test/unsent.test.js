import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quizReducer } from '../src/state/quizReducer.js';
import { createUnsent } from '../src/state/unsent.js';
import { createQuestion, createTeam } from '../src/utils/quizFactory.js';

const start = {
  id: 'q',
  modes: { defaultTimer: 30 },
  questions: ['a', 'b', 'c'].map((text) => createQuestion({ text })),
  currentQuestionIndex: 0,
  timer: { remaining: 10, running: false, endsAt: null },
  buzzerEpoch: 0,
  buzzer: { locked: false, order: [], answers: {} },
  teams: [createTeam('One', '1001'), createTeam('Two', '1002')],
  scoreEvents: [],
  projectorView: 'question',
};
const one = start.teams[0].id;
const next = { type: 'NEXT_QUESTION', now: 1000 };
const setup = { type: 'LIVE_SETUP', payload: { run: 0, options: { steps: 3 } } };
const right = {
  type: 'SCORE_APPLY',
  payload: { teamId: one, delta: 10, label: 'correct' },
  eventId: 'evt-1',
};

/** Does `mine` on one side while the server has got `theirs`, then catches up. */
function meet(mine, theirs, from = start) {
  const unsent = createUnsent();
  let quiz = from;
  const dispatch = (action) => {
    quiz = quizReducer(quiz, action);
  };
  mine.forEach((action) => {
    const before = quiz;
    dispatch(action);
    unsent.note(action, before);
  });
  quiz = theirs.reduce(quizReducer, from);
  unsent.redo(() => quiz, dispatch);
  return quiz;
}

test('a press made while the desk set the question up is not lost', () => {
  const quiz = meet([next, right], [setup]);
  assert.equal(quiz.currentQuestionIndex, 1);
  assert.equal(quiz.teams[0].score, 10);
  assert.equal(meet([next, next], [setup]).currentQuestionIndex, 2);
});

test('nothing happens twice, or to a question it was not meant for', () => {
  // Both pressed Next, or the server had it already and only its reply was lost.
  assert.equal(meet([next], [next]).currentQuestionIndex, 1);
  assert.equal(meet([right], [right]).teams[0].score, 10);
  const reveal = { type: 'SET_PROJECTOR_VIEW', payload: 'answer' };
  assert.equal(meet([reveal], [next]).projectorView, 'question');
  assert.equal(meet([reveal], [setup]).projectorView, 'answer');
});

test('what the server has is forgotten', () => {
  const unsent = createUnsent();
  unsent.note(next, start);
  const mark = unsent.mark();
  unsent.note(right, start);
  unsent.sent(mark);
  let quiz = start;
  unsent.redo(
    () => quiz,
    (action) => {
      quiz = quizReducer(quiz, action);
    },
  );
  assert.deepEqual([quiz.currentQuestionIndex, quiz.teams[0].score], [0, 10]);
});
