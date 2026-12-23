import { createItem } from '../components/builder/itemKinds.js';
import { createEmptyQuiz } from '../utils/quizFactory.js';

let firstItem = null;

/** Picks what the next new quiz begins with, such as "preset:rapid". */
export function startDraftWith(kind) {
  firstItem = kind;
}

/** Pure, because React may ask twice; the choice is cleared with `clearDraftStart`. */
export function createDraft() {
  const quiz = createEmptyQuiz();
  if (!firstItem) return quiz;
  const item = createItem(firstItem, { round: 1, roundName: '', timer: quiz.modes.defaultTimer });
  return { ...quiz, questions: [item] };
}

export function clearDraftStart() {
  firstItem = null;
}
