/**
 * What this desk or remote did that the server doesn't have yet.
 *
 * The server takes one change at a time, and turns away one that was made before it
 * heard of another. An HTML question sets itself up on the desk and on the remote at the
 * same moment, so that happens on every one of them. The newer quiz is then taken over,
 * and what was done here is done again on top of it, so that no press is ever lost.
 */
import { liveOf } from './live.js';

const itemOf = (quiz) => quiz.questions[quiz.currentQuestionIndex]?.id;

/** Where the quiz stood when something was done. */
const placeOf = (quiz) => ({
  item: itemOf(quiz),
  step: liveOf(quiz).step,
  epoch: quiz.buzzerEpoch || 0,
  lastEvent: quiz.scoreEvents.at(-1)?.id,
});

const always = () => true;
const sameItem = (quiz, { place }) => itemOf(quiz) === place.item;
const sameRound = (quiz, { place }) => (quiz.buzzerEpoch || 0) === place.epoch;
const isNew = (quiz, { action }) => !quiz.scoreEvents.some(({ id }) => id === action.eventId);

/** Whether to do it again. Never twice, and never to a question it wasn't meant for. */
const STILL_COUNTS = {
  // When both press Next, the quiz goes on by one.
  NEXT_QUESTION: sameItem,
  PREV_QUESTION: sameItem,
  GOTO_QUESTION: (quiz, { action }) => quiz.currentQuestionIndex !== action.payload,
  LIVE_SETUP: sameItem,
  LIVE_STATE: sameItem,
  LIVE_STEP: (quiz, entry) => sameItem(quiz, entry) && liveOf(quiz).step === entry.place.step,
  TIMER_START: sameItem,
  TIMER_PAUSE: sameItem,
  TIMER_RESET: sameItem,
  // The answer to one question must not open the next one.
  SET_PROJECTOR_VIEW: (quiz, entry) =>
    sameItem(quiz, entry) || !entry.action.payload.startsWith('answer'),
  REVEAL_PROJECTOR_QUESTION: sameItem,
  BUZZER_RESET: sameRound,
  POUNCE_CLOSE: sameRound,
  PASS_ON: (quiz, entry) => sameRound(quiz, entry) && isNew(quiz, entry),
  SCORE_APPLY: isNew,
  SCORE_UNDO: (quiz, { place }) => quiz.scoreEvents.at(-1)?.id === place.lastEvent,
  ADD_QUESTION: (quiz, { action }) =>
    !quiz.questions.some(({ id }) => id === action.payload.item.id),
  UPDATE_QUESTION: always,
  UPDATE_ALL_QUESTIONS: always,
  DELETE_QUESTION: always,
  MOVE_QUESTION: always,
  UPDATE_META: always,
  UPDATE_THEME: always,
};

export function createUnsent() {
  let entries = [];
  let count = 0;
  return {
    /** Remembers something that changed the quiz `before`. */
    note(action, before) {
      if (!Object.hasOwn(STILL_COUNTS, action.type)) return;
      count += 1;
      entries.push({ action, place: placeOf(before), number: count });
    },
    /** Everything up to now. Handed to `sent` once the server has it. */
    mark: () => count,
    sent(mark) {
      entries = entries.filter(({ number }) => number > mark);
    },
    clear() {
      entries = [];
    },
    /** Does it all again on the newer quiz. It stays unsent until the server has it. */
    redo(getQuiz, dispatch) {
      entries = entries.filter((entry) => {
        const quiz = getQuiz();
        if (!quiz || !STILL_COUNTS[entry.action.type](quiz, entry)) return false;
        dispatch(entry.action);
        return getQuiz() !== quiz;
      });
    },
  };
}
