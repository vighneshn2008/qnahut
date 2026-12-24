import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publishableContent, quizReducer } from '../src/state/quizReducer.js';
import { PRESETS, presetAnswer, presetProblem, startPreset } from '../src/live/presets.js';
import { insertItem, moveItem, roundAt } from '../src/state/runningOrder.js';
import { currentPoints, soundOf } from '../src/state/live.js';
import { answeringTeam } from '../src/state/passing.js';
import { createQuestion, createSlide, createTeam } from '../src/utils/quizFactory.js';

const make = () => ({
  id: 'q',
  modes: { defaultTimer: 30 },
  questions: [
    createQuestion({ text: 'a', timer: 10 }),
    createQuestion({ text: 'b', timer: 20 }),
    createQuestion({ text: 'c', timer: 30 }),
  ],
  currentQuestionIndex: 0,
  timer: { remaining: 10, running: false, endsAt: null },
  buzzerEpoch: 0,
  buzzer: { locked: false, order: [], answers: {} },
  teams: [createTeam('One', '1001'), createTeam('Two', '1002')],
  scoreEvents: [],
  projectorView: 'question',
});

const run = (state, ...actions) => actions.reduce(quizReducer, state);

test('moving on hides the previous answer and starts the clock', () => {
  const state = run({ ...make(), projectorView: 'answer' }, { type: 'NEXT_QUESTION', now: 1000 });
  assert.equal(state.projectorView, 'question');
  assert.deepEqual(state.timer, { remaining: 20, running: true, endsAt: 21000 });
});

test('Next on the last item changes nothing', () => {
  const state = { ...make(), currentQuestionIndex: 2 };
  assert.equal(run(state, { type: 'NEXT_QUESTION', now: 0 }), state);
});

test('reordering and deleting keep the same question on screen', () => {
  const start = { ...make(), currentQuestionIndex: 1 };
  const [first, current] = start.questions;
  const moved = run(start, {
    type: 'MOVE_QUESTION',
    payload: { id: current.id, to: 2 },
    now: 0,
  });
  assert.equal(moved.currentQuestionIndex, 2);
  assert.equal(moved.questions[moved.currentQuestionIndex].id, current.id);
  const deleted = run(start, { type: 'DELETE_QUESTION', payload: first.id, now: 0 });
  assert.equal(deleted.questions[deleted.currentQuestionIndex].id, current.id);
});

test('pause, reset and restart are all published', () => {
  const running = run(make(), { type: 'TIMER_START', now: 0 });
  const paused = run(running, { type: 'TIMER_PAUSE', now: 4000 });
  assert.equal(paused.timer.remaining, 6);
  const reset = run(paused, { type: 'TIMER_RESET' });
  assert.notEqual(publishableContent(paused), publishableContent(reset));
});

test('starting a finished timer runs it again', () => {
  const finished = { ...make(), timer: { remaining: 0, running: false, endsAt: null } };
  assert.equal(run(finished, { type: 'TIMER_START', now: 0 }).timer.remaining, 10);
});

test('fractional scores stay tidy and undo restores them', () => {
  const start = make();
  const teamId = start.teams[0].id;
  const score = (delta) => ({ type: 'SCORE_APPLY', payload: { teamId, delta, label: 'x' } });
  const state = run(start, score(0.1), score(0.2));
  assert.equal(state.teams[0].score, 0.3);
  assert.equal(run(state, { type: 'SCORE_UNDO' }).teams[0].score, 0.1);
});

test('a slide has no running timer', () => {
  const state = make();
  state.questions[1] = createSlide('info');
  assert.equal(run(state, { type: 'NEXT_QUESTION', now: 0 }).timer.running, false);
});

const setup = (state, options, run = state.live?.run ?? 0) =>
  quizReducer(state, { type: 'LIVE_SETUP', payload: { run, options } });

test('each new clue lowers the points, clears the buzz and restarts the clock', () => {
  let state = setup(make(), { steps: 3, points: [30, 20, 10], freshStart: true });
  assert.equal(currentPoints(state).right, 30);
  state = { ...state, buzzer: { locked: true, order: [{ teamId: 'x', time: 1 }], answers: {} } };
  state = quizReducer(state, { type: 'LIVE_STEP', payload: 1, now: 5000 });
  assert.equal(currentPoints(state).right, 20);
  assert.equal(state.buzzer.order.length, 0);
  assert.equal(state.buzzerEpoch, 1);
  assert.equal(state.timer.endsAt, 15000);
  for (let i = 0; i < 5; i += 1)
    state = quizReducer(state, { type: 'LIVE_STEP', payload: 1, now: 1 });
  assert.equal(state.live.step, 3);
});

test('the next question starts clean, and late messages from the old one are ignored', () => {
  let state = setup(make(), { steps: 3, points: [30, 20, 10] });
  state = quizReducer(state, { type: 'NEXT_QUESTION', now: 0 });
  assert.equal(currentPoints(state).right, 10);
  assert.equal(setup(state, { points: 99 }, 0), state);
  assert.equal(
    quizReducer(state, { type: 'LIVE_STATE', payload: { run: 0, patch: { a: 1 } } }),
    state,
  );
});

test('a question that asks to be kept is remembered with its clock stopped', () => {
  let state = setup(make(), { keep: true, holdClock: true });
  assert.equal(state.timer.running, false);
  state = quizReducer(state, {
    type: 'LIVE_STATE',
    payload: { run: state.live.run, patch: { used: ['0-1'] } },
  });
  state = quizReducer(state, { type: 'NEXT_QUESTION', now: 0 });
  assert.deepEqual(state.live.state, {});
  state = quizReducer(state, { type: 'PREV_QUESTION', now: 0 });
  assert.deepEqual(state.live.state, { used: ['0-1'] });
  assert.equal(state.timer.running, false);
});

test('setup refuses nonsense and does not change anything twice', () => {
  const state = setup(make(), { steps: 9999, points: ['x', NaN], wrong: 'no', keep: 'yes' });
  assert.equal(state.live.steps, 60);
  assert.equal(state.live.points, null);
  assert.equal(state.live.keep, false);
  assert.equal(setup(state, { steps: 9999 }), state);
});

test('every ready-made question has a working example', () => {
  for (const [key, preset] of Object.entries(PRESETS)) {
    const blank = createQuestion(startPreset(key));
    // An empty wheel has the teams on it.
    if (key !== 'wheel') {
      assert.notEqual(presetProblem(blank), '', `${key} should not save while empty`);
    }
    // A film is too big to carry an example around.
    if (key === 'film') continue;
    const form = { ...blank, ...preset.example() };
    assert.equal(presetProblem(form), '', key);
    assert.equal(typeof presetAnswer(form), 'string');
  }
});

test('a question added before the one on screen does not change the screen', () => {
  const start = { ...make(), currentQuestionIndex: 1 };
  const item = createQuestion({ text: 'New' });
  const added = run(start, { type: 'ADD_QUESTION', payload: { item, index: 0 }, now: 0 });
  assert.equal(added.questions[0].id, item.id);
  assert.equal(added.currentQuestionIndex, 2);
});

test('items move to where they are dropped, in both directions', () => {
  const items = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const order = (list) => list.map(({ id }) => id).join('');
  assert.equal(order(moveItem(items, 'a', 2)), 'bcad');
  assert.equal(order(moveItem(items, 'd', 1)), 'adbc');
  assert.equal(order(moveItem(items, 'a', 99)), 'bcda');
  assert.equal(moveItem(items, 'b', 1), items);
  assert.equal(order(insertItem(items, { id: 'x' }, 1)), 'axbcd');
});

test('a new question joins its round, and one after a round title starts the next', () => {
  const items = [createQuestion({ round: 2, roundName: 'Music' }), createSlide('round-header')];
  assert.deepEqual(roundAt(items, 1), { round: 2, roundName: 'Music' });
  assert.deepEqual(roundAt(items, 2), { round: 3, roundName: '' });
  assert.deepEqual(roundAt([], 0), { round: 1, roundName: '' });
});

const passing = (passOn, extra = {}) => {
  const state = make();
  state.teams.push(createTeam('Three', '1003'));
  state.modes = { ...state.modes, buzzer: true, passOn, passPoints: 5, ...extra };
  state.buzzer.order = [{ teamId: state.teams[1].id, time: 100 }];
  return { state, ids: state.teams.map(({ id }) => id) };
};
const wrong = (teamId, now) => ({
  type: 'SCORE_APPLY',
  payload: { teamId, delta: -5, label: 'wrong' },
  now,
});
const onTurn = (state) => state.buzzer.order.map(({ teamId }) => teamId);

test('a wrong answer goes round the tables until every team has had a go', () => {
  const { state, ids } = passing('next');
  const first = run(state, wrong(ids[1], 1000));
  assert.deepEqual(onTurn(first), [ids[2]]);
  assert.equal(currentPoints(first).right, 5);
  assert.deepEqual(first.timer, { remaining: 10, running: true, endsAt: 11000 });
  assert.ok(first.buzzerEpoch > state.buzzerEpoch);
  // A team that isn't answering can lose points without moving the question on.
  assert.deepEqual(onTurn(run(first, wrong(ids[0], 1500))), [ids[2]]);

  const second = run(first, { type: 'PASS_ON', payload: ids[2], now: 2000 });
  assert.deepEqual(onTurn(second), [ids[0]]);
  assert.equal(second.teams[2].score, 0);
  const over = run(second, wrong(ids[0], 3000));
  assert.deepEqual(onTurn(over), []);
  assert.equal(over.timer.running, false);
  assert.equal(run(over, { type: 'NEXT_QUESTION', now: 0 }).passed, null);
});

test('a wrong answer can open the buzzers again, keeping whoever buzzed second', () => {
  const alone = passing('open');
  assert.deepEqual(onTurn(run(alone.state, wrong(alone.ids[1], 1000))), []);
  const queue = passing('open', { allowMultipleBuzzes: true });
  queue.state.buzzer.order.push({ teamId: queue.ids[0], time: 200 });
  assert.deepEqual(onTurn(run(queue.state, wrong(queue.ids[1], 1000))), [queue.ids[0]]);
});

test('undo gives back the points and the turn', () => {
  const { state, ids } = passing('next');
  const undone = run(state, wrong(ids[1], 1000), { type: 'SCORE_UNDO' });
  assert.equal(undone.teams[1].score, 0);
  assert.deepEqual(onTurn(undone), [ids[1]]);
  assert.equal(undone.passed, null);
  assert.ok(undone.buzzerEpoch > state.buzzerEpoch + 1);
});

test('the desk waits for the first team, unless all of them type or pounce', () => {
  const { state, ids } = passing('next');
  assert.equal(answeringTeam(state), ids[1]);
  assert.equal(answeringTeam(run(state, wrong(ids[1], 1000))), ids[2]);

  const typed = { requireTextAnswer: true };
  const onlyFirst = passing('', typed);
  assert.equal(answeringTeam(onlyFirst.state), onlyFirst.ids[1]);
  const everybody = passing('', { ...typed, allowMultipleBuzzes: true });
  assert.equal(answeringTeam(everybody.state), undefined);
  assert.equal(answeringTeam(passing('', { pounce: true }).state), undefined);
});

test('nothing is passed on unless the question asks for it', () => {
  const { state, ids } = passing('');
  const next = run(state, wrong(ids[1], 1000));
  assert.deepEqual(onTurn(next), [ids[1]]);
  assert.equal(next.buzzerEpoch, state.buzzerEpoch);
});

test('right and wrong answers make a sound, passes and corrections do not', () => {
  assert.equal(soundOf({ label: 'correct', delta: 10 }), 'right');
  assert.equal(soundOf({ label: 'partial', delta: 5 }), 'right');
  assert.equal(soundOf({ label: 'wrong', delta: 0 }), 'wrong');
  assert.equal(soundOf({ label: 'html', delta: -5 }), 'wrong');
  assert.equal(soundOf({ label: 'pass', delta: 0 }), '');
  assert.equal(soundOf({ label: 'custom', delta: -10 }), '');
});

const pouncing = () => {
  const state = make();
  state.teams.push(createTeam('Three', '1003'));
  state.questions[0].modes = { pounce: true, buzzer: false, passOn: 'next' };
  state.buzzer.answers = { [state.teams[1].id]: 'Paris' };
  return state;
};

test('a closed pounce keeps its answers, and the bounce skips those teams', () => {
  const start = pouncing();
  const [one, two, three] = start.teams.map((team) => team.id);
  const closed = run(start, { type: 'POUNCE_CLOSE', now: 1000 });
  assert.deepEqual(closed.pounce.answers, { [two]: 'Paris' });
  assert.deepEqual(closed.buzzer, { locked: false, order: [], answers: {} });
  assert.equal(closed.buzzerEpoch, 1);
  assert.equal(closed.timer.endsAt, 11000);
  assert.equal(run(closed, { type: 'POUNCE_CLOSE', now: 2000 }), closed);

  const wrong = (teamId) => ({
    type: 'SCORE_APPLY',
    payload: { teamId, delta: -5, label: 'wrong' },
    now: 2000,
  });
  const bounced = run(closed, wrong(one));
  assert.equal(bounced.buzzer.order[0].teamId, three);
  // Marking the pounce itself never moves the question on.
  assert.equal(run(bounced, wrong(two)).buzzer.order[0].teamId, three);
  assert.equal(run(bounced, { type: 'NEXT_QUESTION', now: 3000 }).pounce, null);
});

test('a pounce is worth double, or its own points', () => {
  const closed = run(pouncing(), { type: 'POUNCE_CLOSE', now: 0 });
  const [one, two] = closed.teams;
  const points = (state, team) => {
    const { right, wrong } = currentPoints(state, team.id);
    return [right, wrong];
  };
  assert.deepEqual(points(closed, one), [10, -5]);
  assert.deepEqual(points(closed, two), [20, -10]);
  Object.assign(closed.questions[0].modes, { pounceRight: 15, pounceWrong: 0 });
  assert.deepEqual(points(closed, two), [15, 0]);
});
