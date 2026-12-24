import { useEffect, useRef } from 'react';
import { isField } from '../utils/keys.js';

/**
 * Runs `actions.n` when N is pressed, and so on. Every shortcut is one letter, and never
 * S, which saves together with Ctrl. Typing, held keys, browser shortcuts such as Ctrl+P
 * and anything pressed while a window is open are left alone.
 */
export function useLetterKeys(actions) {
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  useEffect(() => {
    function handleKey(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (isField(event.target) || document.querySelector('[role="dialog"]')) return;
      const action = actionsRef.current?.[event.key.toLowerCase()];
      if (!action) return;
      event.preventDefault();
      action();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);
}
