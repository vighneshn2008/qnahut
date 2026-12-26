import { useEffect, useRef } from 'react';
import { useQuiz } from '../context/QuizContext.jsx';
import { desktop } from '../utils/files.js';
import { useLetterKeys } from './useLetterKeys.js';

/**
 * The keys of the desk. The server and the desktop app hand the same ones on from the big
 * screen, see `DESK_KEYS` there.
 */
function deskKeys(quiz) {
  return {
    t: () => (quiz.quiz.timer.running ? quiz.timerPause() : quiz.timerStart()),
    n: quiz.nextQuestion,
    p: quiz.prevQuestion,
    b: quiz.resetBuzzer,
    l: () => quiz.setProjectorView('leaderboard'),
    // What the two buttons of a presentation clicker send.
    pagedown: quiz.nextQuestion,
    pageup: quiz.prevQuestion,
  };
}

/** `isFree` is false while something else is open on the desk. The big screen's keys go on. */
export function useHostShortcuts(enabled, isFree) {
  const quiz = useQuiz();
  const { onScreenKey } = quiz;
  const isOn = enabled && Boolean(quiz.quiz);
  const keysRef = useRef(null);
  keysRef.current = isOn ? deskKeys(quiz) : null;

  useLetterKeys(isFree && keysRef.current);

  useEffect(() => {
    const press = (key) => keysRef.current?.[key.toLowerCase()]?.();
    const stops = [onScreenKey(press), desktop?.onDeskKey(press)];
    return () => stops.forEach((stop) => stop?.());
  }, [onScreenKey]);
}

/** On the big screen: the same keys, for the desk to act on. */
export function useDeskKeys() {
  const { sendKey } = useQuiz();
  useLetterKeys(
    Object.fromEntries(
      ['t', 'n', 'p', 'b', 'l', 'pagedown', 'pageup'].map((key) => [key, () => sendKey(key)]),
    ),
  );
}
