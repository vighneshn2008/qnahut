/**
 * The server's buzzer rules. Pure functions, so the order and the timestamps
 * are decided in exactly one place and can be tested without a network.
 */

export const MAX_ANSWER_LENGTH = 500;

export function emptyBuzzer(epoch = 0) {
  return { epoch, order: [], answers: {} };
}

/** The rules for the item on screen: its own, over the ones the quiz started with. */
export function modesOf(quiz, item = quiz.questions?.[quiz.currentQuestionIndex]) {
  const modes = quiz.modes || {};
  return {
    ...modes,
    projectorLeaderboard: modes.leaderboard !== false && modes.projectorLeaderboard !== false,
    ...item?.modes,
  };
}

export function isLocked(buzzer, modes = {}) {
  return modes.allowMultipleBuzzes !== true && buzzer.order.length > 0;
}

/**
 * After a wrong answer the desk may pass a question on. Teams that had their go are
 * out, and when it goes from table to table nobody can buzz in between.
 */
export function isShutOut(quiz, teamId) {
  const out = Array.isArray(quiz.passed?.out) ? quiz.passed.out : [];
  return out.includes(teamId) || (out.length > 0 && modesOf(quiz).passOn === 'next');
}

function acceptsInput(quiz, teamId) {
  const item = quiz.questions?.[quiz.currentQuestionIndex];
  if (item?.isSlide || quiz.live?.buzzers === false) return false;
  if (isShutOut(quiz, teamId)) return false;
  return Boolean(quiz.teams?.some((team) => team.id === teamId));
}

/** Returns a new buzzer, or the same object when the buzz is refused. */
export function applyBuzz(buzzer, quiz, teamId, time) {
  const modes = modesOf(quiz);
  if (!modes.buzzer || modes.requireTextAnswer) return buzzer;
  if (!acceptsInput(quiz, teamId)) return buzzer;
  if (buzzer.order.some((entry) => entry.teamId === teamId)) return buzzer;
  if (isLocked(buzzer, modes)) return buzzer;
  return { ...buzzer, order: [...buzzer.order, { teamId, time }] };
}

/** In text-answer mode, submitting an answer is also the team's buzz. */
export function applyAnswer(buzzer, quiz, teamId, text, time) {
  const modes = modesOf(quiz);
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
