import { useEffect, useRef, useState } from 'react';
import { hasPounced, modesOf } from '../../../server/buzzer.js';
import { useTheme } from '../../context/ThemeContext.jsx';
import { usesFrame } from '../../live/frameDocument.js';
import { liveOf, soundOf } from '../../state/live.js';
import { answeringTeam, wasPassedOn } from '../../state/passing.js';
import { playBuzz, playSound } from '../../utils/sound.js';
import { serverNow } from '../../utils/sync.js';

/** The moments that take over the big screen for a second or three. */

const BUZZ_MS = 2600;
const RIGHT_MS = 3000;
const WRONG_MS = 1200;
// A buzz that comes back after an undo was announced long ago.
const OLD_MS = 5000;

/** `value` is forgotten after so many milliseconds. */
function useForget(value, forget, wait) {
  const forgetRef = useRef(forget);
  forgetRef.current = forget;
  useEffect(() => {
    if (!value) return undefined;
    const timeout = window.setTimeout(() => forgetRef.current(null), wait);
    return () => window.clearTimeout(timeout);
  }, [value, wait]);
}

/** The team whose buzz is being announced, for a couple of seconds. */
export function useBuzzMoment(quiz) {
  const { theme } = useTheme();
  const [team, setTeam] = useState(null);
  const seenRef = useRef(null);
  const sound = theme.buzzerSoundDataUrl;
  // While all of them write or pounce nobody is first, and everyone keeps reading.
  const first = answeringTeam(quiz) ? quiz.buzzer.order[0] : null;
  const buzzKey = first ? `${quiz.buzzerEpoch}:${first.teamId}:${first.time}` : '';
  const quizRef = useRef(quiz);
  quizRef.current = quiz;

  useEffect(() => {
    // A buzz from before this screen opened is old news.
    const isNew = seenRef.current !== null && seenRef.current !== buzzKey;
    seenRef.current = buzzKey;
    if (!buzzKey || !isNew) {
      if (!buzzKey) setTeam(null);
      return undefined;
    }
    const [, teamId, time] = buzzKey.split(':');
    const show = (play) => {
      setTeam(quizRef.current.teams.find(({ id }) => id === teamId) || null);
      play();
    };
    if (!wasPassedOn(quizRef.current)) {
      if (serverNow() - time > OLD_MS) return undefined;
      show(() => playBuzz(sound));
      return undefined;
    }
    // Handed on: the room first sees that the answer before was wrong.
    const isAfterWrong = soundOf(quizRef.current.scoreEvents.at(-1) || {}) === 'wrong';
    setTeam(null);
    const timeout = window.setTimeout(
      () => show(() => playSound('passed')),
      isAfterWrong ? WRONG_MS : 0,
    );
    return () => window.clearTimeout(timeout);
  }, [buzzKey, sound]);

  useForget(team, setTeam, BUZZ_MS);
  return team;
}

/** What to tell the room about the answer that has just been marked, or null. */
function verdictOf(quiz) {
  const last = quiz.scoreEvents.at(-1);
  const kind = soundOf(last);
  if (!kind) return null;
  const question = quiz.questions[quiz.currentQuestionIndex];
  // Written answers and pounces are marked one after another, and a game goes on
  // by itself: the question stays on the screen for all of them.
  const isAlone =
    question !== undefined &&
    last.questionId === question.id &&
    !modesOf(quiz).requireTextAnswer &&
    !hasPounced(quiz, last.teamId) &&
    !usesFrame(question);
  // In a game with buttons of its own, such as Rapid fire, the next one comes at once.
  const isQuick = liveOf(quiz).buzzers === false;
  return { kind, isAlone, isQuick, isPartly: last.label === 'partial', ...last };
}

/**
 * The right or wrong answer that is being shown, see `verdictOf`. It is read while
 * rendering, so that the set gets the close-up together with the points.
 */
export function useVerdict(quiz, stage) {
  const count = quiz.scoreEvents.length;
  const [seen, setSeen] = useState({ id: quiz.id, count });
  const [verdict, setVerdict] = useState(null);

  if (seen.id !== quiz.id || seen.count !== count) {
    const isNew = seen.id === quiz.id && count > seen.count;
    const next = isNew ? verdictOf(quiz) : null;
    setSeen({ id: quiz.id, count });
    // A correction leaves it alone, and undo takes it back without a sound.
    if (next || !isNew) setVerdict(next);
  }

  useEffect(() => {
    if (verdict?.kind === 'right') {
      playSound('correct', !verdict.isQuick);
      stage?.right(verdict.teamId, verdict.isQuick);
    } else if (verdict) {
      playSound('wrong', !verdict.isQuick);
      stage?.wrong(verdict.teamId, verdict.isQuick);
    }
    // Only as it is marked, not when the set starts a moment later.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verdict]);

  useForget(verdict, setVerdict, verdict?.kind === 'right' ? RIGHT_MS : WRONG_MS);
  return verdict;
}

/** Names a team for a few seconds after its phone drops off. */
export function useOfflineNotice(quiz) {
  const [name, setName] = useState(null);
  const previousRef = useRef(null);

  useEffect(() => {
    const connected = new Set(quiz.teams.filter((team) => team.connected).map((team) => team.id));
    const lost = quiz.teams.find(
      (team) => previousRef.current?.has(team.id) && !connected.has(team.id),
    );
    if (lost) setName(lost.name);
    previousRef.current = connected;
  }, [quiz.teams]);

  useForget(name, setName, 3500);
  return name;
}
