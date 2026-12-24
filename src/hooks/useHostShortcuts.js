import { useEffect } from 'react';
import { useQuiz } from '../context/QuizContext.jsx';
import { desktop } from '../utils/files.js';
import { useLetterKeys } from './useLetterKeys.js';

/** The keys of the desk. The desktop app hands on the same ones, see `DESK_KEYS` there. */
export function useHostShortcuts(enabled = true) {
  const quiz = useQuiz();
  const isOn = enabled && Boolean(quiz.quiz);

  useLetterKeys(
    isOn && {
      t: () => (quiz.quiz.timer.running ? quiz.timerPause() : quiz.timerStart()),
      n: quiz.nextQuestion,
      p: quiz.prevQuestion,
      b: quiz.resetBuzzer,
      l: () => quiz.setProjectorView('leaderboard'),
      // What the two buttons of a presentation clicker send.
      pagedown: quiz.nextQuestion,
      pageup: quiz.prevQuestion,
    },
  );

  // Keys pressed on the big screen's window reach the desk too.
  useEffect(() => {
    if (!isOn) return undefined;
    return desktop?.onDeskKey((key) => window.dispatchEvent(new KeyboardEvent('keydown', { key })));
  }, [isOn]);
}
