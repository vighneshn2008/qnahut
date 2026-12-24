/**
 * What happens after a wrong answer, when a question asks for it: the others may
 * buzz again (`passOn: 'open'`), or the next team gets it (`passOn: 'next'`).
 *
 * `quiz.passed` is null until then, and `{ out, at }` after: the teams that have
 * had their go, and when the question last moved on.
 */
import { hasPounced, modesOf } from '../../server/buzzer.js';

export function canPass(quiz) {
  const item = quiz.questions[quiz.currentQuestionIndex];
  const { passOn, buzzer, requireTextAnswer } = modesOf(quiz);
  if (!item || item.isSlide || requireTextAnswer || quiz.live?.buzzers === false) return false;
  return passOn === 'next' || (passOn === 'open' && buzzer === true);
}

export const isOut = (quiz, teamId) => quiz.passed?.out.includes(teamId) === true;

/** The team everybody is waiting for. While all of them type or pounce, there is none. */
export function answeringTeam(quiz) {
  const { requireTextAnswer, allowMultipleBuzzes } = modesOf(quiz);
  if (requireTextAnswer && allowMultipleBuzzes) return undefined;
  return quiz.buzzer?.order[0]?.teamId;
}

/** Whether the team answering now was handed the question instead of buzzing for it. */
export function wasPassedOn(quiz) {
  const first = quiz.buzzer?.order[0];
  return Boolean(first && quiz.passed && first.time <= quiz.passed.at);
}

/** Who answers next and who is out, or null when this team isn't the one answering. */
export function passFrom(quiz, teamId, now) {
  if (!canPass(quiz) || isOut(quiz, teamId) || hasPounced(quiz, teamId)) return null;
  const { order } = quiz.buzzer;
  if (order.length > 0 && order[0].teamId !== teamId) return null;
  const out = [...(quiz.passed?.out || []), teamId];
  const isDone = (id) => out.includes(id) || hasPounced(quiz, id);

  let next = order.filter((entry) => !isDone(entry.teamId));
  if (modesOf(quiz).passOn === 'next') {
    const place = quiz.teams.findIndex((team) => team.id === teamId);
    const others = [...quiz.teams.slice(place + 1), ...quiz.teams.slice(0, place)];
    const heir = others.find((team) => !isDone(team.id));
    next = heir ? [{ teamId: heir.id, time: now }] : [];
  }
  return {
    passed: { out, at: now },
    order: next,
    isOver: quiz.teams.every((team) => isDone(team.id)),
  };
}
