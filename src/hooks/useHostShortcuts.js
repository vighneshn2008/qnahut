import { useEffect } from 'react';
import { useQuiz } from '../context/QuizContext.jsx';
import { desktop } from '../utils/files.js';

/**
 * Space: start/pause timer · N: next question · P: previous question
 * Page Down and Page Up, which presentation clickers send, do the same.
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
        case 'pagedown':
          event.preventDefault();
          nextQuestion();
          break;
        case 'p':
        case 'pageup':
          event.preventDefault();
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
    // Keys pressed on the big screen's window reach the desk too.
    const stopKeys = desktop?.onDeskKey((key) =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key })),
    );
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      stopKeys?.();
    };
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
