/**
 * What an interactive HTML question is doing right now: which step it is on,
 * what that step is worth, and anything its own script wants to remember.
 * It lives in the quiz, so the desk, the remote and the big screen agree.
 */

import { hasPounced, modesOf, pouncePoints } from '../../server/buzzer.js';

const MAX_STEPS = 60;
const MAX_STATE_LENGTH = 20_000;

export function emptyLive(run = 0) {
  return {
    run, // goes up each time an item is shown, so late messages are ignored
    ready: false,
    step: 1,
    steps: 1,
    stepName: '',
    points: null, // null: use the question's own points. Otherwise one per step
    wrong: null,
    freshStart: false, // each new step clears the buzzes and restarts the clock
    holdClock: false, // the clock waits until the question starts it
    buzzers: true,
    showsAnswer: false, // draws its own answer instead of the plain answer board
    keep: false, // remembered when the host leaves the question and comes back
    state: {},
  };
}

/** What each team typed, including the pounces once they are closed. */
export const answersOf = (quiz) => ({ ...quiz.pounce?.answers, ...quiz.buzzer?.answers });

export const liveOf = (quiz) => quiz.live || emptyLive();

/** Points the Right, Partial and Wrong buttons give at this moment, or give this team. */
export function currentPoints(quiz, teamId) {
  const question = quiz.questions[quiz.currentQuestionIndex];
  if (hasPounced(quiz, teamId)) {
    const partial = question?.pointsPartial ?? 0;
    return { ...pouncePoints(question, modesOf(quiz)), partial, canBeWrong: true };
  }
  const live = liveOf(quiz);
  const passed = quiz.passed ? modesOf(quiz).passPoints : null;
  return {
    right:
      passed ?? live.points?.[live.step - 1] ?? live.points?.at(-1) ?? question?.pointsCorrect ?? 0,
    wrong: live.wrong ?? question?.pointsWrong ?? 0,
    partial: question?.pointsPartial ?? 0,
    // Even for no points, the room hears that it was wrong. A game such as
    // Rapid fire has buttons of its own.
    canBeWrong: live.buzzers || (live.wrong ?? question?.pointsWrong ?? 0) !== 0,
  };
}

/** The sound a score makes: 'right', 'wrong', or '' for a pass or a correction. */
export function soundOf({ label, delta }) {
  if (label === 'pass' || label === 'custom') return '';
  if (label === 'wrong' || delta < 0) return 'wrong';
  return delta > 0 ? 'right' : '';
}

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

/** Keeps only the options we know, with values that make sense. */
export function applySetup(live, options) {
  const next = { ...live, ready: true };
  if (!options || typeof options !== 'object') return next;
  if (isNumber(options.steps)) {
    next.steps = Math.min(MAX_STEPS, Math.max(1, Math.round(options.steps)));
    next.step = Math.min(live.step, next.steps);
  }
  if (typeof options.stepName === 'string') next.stepName = options.stepName.slice(0, 30);
  if (options.points !== undefined) {
    const points = [options.points].flat().filter(isNumber).slice(0, MAX_STEPS);
    next.points = points.length ? points : null;
  }
  if (options.wrong !== undefined) next.wrong = isNumber(options.wrong) ? options.wrong : null;
  for (const key of ['freshStart', 'holdClock', 'buzzers', 'showsAnswer', 'keep']) {
    if (typeof options[key] === 'boolean') next[key] = options[key];
  }
  return next;
}

/** Merges a script's changes into its saved state; refuses oversized ones. */
export function mergeLiveState(live, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return live;
  const state = { ...live.state, ...patch };
  return JSON.stringify(state).length > MAX_STATE_LENGTH ? live : { ...live, state };
}
