/**
 * The server's buzzer rules. Pure functions, so the order and the timestamps
 * are decided in exactly one place and can be tested without a network.
 */

export const MAX_ANSWER_LENGTH = 500;

export function emptyBuzzer(epoch = 0) {
  return { epoch, order: [], answers: {} };
}

export function isLocked(buzzer, modes = {}) {
  return modes.allowMultipleBuzzes !== true && buzzer.order.length > 0;
}

function acceptsInput(quiz, teamId) {
  const item = quiz.questions?.[quiz.currentQuestionIndex];
  if (item?.isSlide || quiz.live?.buzzers === false) return false;
  return Boolean(quiz.teams?.some((team) => team.id === teamId));
}

/** Returns a new buzzer, or the same object when the buzz is refused. */
export function applyBuzz(buzzer, quiz, teamId, time) {
  const modes = quiz.modes || {};
  if (!modes.buzzer || modes.requireTextAnswer) return buzzer;
  if (!acceptsInput(quiz, teamId)) return buzzer;
  if (buzzer.order.some((entry) => entry.teamId === teamId)) return buzzer;
  if (isLocked(buzzer, modes)) return buzzer;
  return { ...buzzer, order: [...buzzer.order, { teamId, time }] };
}

/** In text-answer mode, submitting an answer is also the team's buzz. */
export function applyAnswer(buzzer, quiz, teamId, text, time) {
  const modes = quiz.modes || {};
  if (!modes.requireTextAnswer) return buzzer;
  if (!acceptsInput(quiz, teamId)) return buzzer;
  const answer = String(text ?? '')
    .trim()
    .slice(0, MAX_ANSWER_LENGTH);
  if (!answer || Object.hasOwn(buzzer.answers, teamId)) return buzzer;
  const alreadyIn = buzzer.order.some((entry) => entry.teamId === teamId);
  if (!alreadyIn && isLocked(buzzer, modes)) return buzzer;
  return {
    ...buzzer,
    order: alreadyIn ? buzzer.order : [...buzzer.order, { teamId, time }],
    answers: { ...buzzer.answers, [teamId]: answer },
  };
}

/** Drops entries for teams the host has since removed. */
export function pruneBuzzer(buzzer, teams = []) {
  const ids = new Set(teams.map((team) => team.id));
  return {
    epoch: buzzer.epoch,
    order: buzzer.order.filter((entry) => ids.has(entry.teamId)),
    answers: Object.fromEntries(Object.entries(buzzer.answers).filter(([id]) => ids.has(id))),
  };
}
