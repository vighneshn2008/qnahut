/**
 * The server's buzzer rules. Pure functions, so the order and the timestamps
 * are decided in exactly one place and can be tested without a network.
 */

export const MAX_ANSWER_LENGTH = 500;

export function emptyBuzzer(epoch = 0) {
  return { epoch, order: [], answers: {} };
}

const itemOf = (quiz) => quiz.questions?.[quiz.currentQuestionIndex];

/** How an item is played: its own rules, over the ones the quiz started with. */
export function rulesOf(quiz, item = itemOf(quiz)) {
  const modes = quiz.modes || {};
  return {
    ...modes,
    projectorLeaderboard: modes.leaderboard !== false && modes.projectorLeaderboard !== false,
    ...item?.modes,
  };
}

/** Games and HTML questions run their own show, so they can't be pounced on. */
export const canPounce = (item) => Boolean(item) && !item.isSlide && item.type !== 'html';

/**
 * A pounce question starts with teams secretly typing an answer. Closing the pounce
 * puts those in `quiz.pounce.answers`, and the question goes to everyone else.
 */
export function isPouncing(quiz) {
  return !quiz.pounce && canPounce(itemOf(quiz)) && rulesOf(quiz).pounce === true;
}

export const hasPounced = (quiz, teamId) => Object.hasOwn(quiz.pounce?.answers || {}, teamId);

/** What a pounce wins or costs: twice the question's points, unless it has its own. */
export function pouncePoints(item, { pounceRight, pounceWrong }) {
  return {
    right: pounceRight ?? (item?.pointsCorrect || 0) * 2,
    wrong: pounceWrong ?? (item?.pointsWrong || 0) * 2,
  };
}

/** The rules at this moment. While teams can pounce, each of them types an answer. */
export function modesOf(quiz) {
  const rules = rulesOf(quiz);
  if (!isPouncing(quiz)) return rules;
  return {
    ...rules,
    requireTextAnswer: true,
    allowMultipleBuzzes: true,
    hideQuestionAfterBuzz: false,
  };
}

export function isLocked(buzzer, modes = {}) {
  return modes.allowMultipleBuzzes !== true && buzzer.order.length > 0;
}

/**
 * After a wrong answer the desk may pass a question on. Teams that had their go are
 * out, and when it goes from table to table nobody can buzz in between. A team that
 * pounced has had its go too.
 */
export function isShutOut(quiz, teamId) {
  if (hasPounced(quiz, teamId)) return true;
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
