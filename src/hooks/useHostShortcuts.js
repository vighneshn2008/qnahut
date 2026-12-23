import { useEffect } from 'react';
import { useQuiz } from '../context/QuizContext.jsx';

/**
 * Space: start/pause timer · N: next question · P: previous question
 * B: reset buzzer · L: jump projector to the leaderboard
 */
export function useHostShortcuts(enabled = true) {
  const {
    quiz,
    timerStart,
    timerPause,
    nextQuestion,
    prevQuestion,
    resetBuzzer,
    setProjectorView,
  } = useQuiz();

  useEffect(() => {
    if (!enabled || !quiz) return undefined;
    function handleKeyDown(event) {
      // Leave browser shortcuts (Ctrl+P, Ctrl+L…), typing and held keys alone.
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return;
      if (event.target.isContentEditable || document.querySelector('[role="dialog"]')) return;
      switch (event.key.toLowerCase()) {
        case ' ':
          event.preventDefault();
          quiz.timer.running ? timerPause() : timerStart();
          break;
        case 'n':
          nextQuestion();
          break;
        case 'p':
          prevQuestion();
          break;
        case 'b':
          resetBuzzer();
          break;
        case 'l':
          setProjectorView('leaderboard');
          break;
        default:
          break;
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    enabled,
    quiz,
    timerStart,
    timerPause,
    nextQuestion,
    prevQuestion,
    resetBuzzer,
    setProjectorView,
  ]);
}
