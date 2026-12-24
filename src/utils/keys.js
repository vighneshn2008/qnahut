/** Whether a key pressed here belongs to a field that is being filled in. */
export const isField = (element) =>
  Boolean(element?.closest?.('input, textarea, select, [contenteditable="true"]'));

/**
 * The space bar only writes. A stray tap on it must never press the button that was
 * clicked last, scroll the desk or stop a video.
 */
export function silenceSpaceBar() {
  function handleKey(event) {
    if (event.key === ' ' && !isField(event.target)) event.preventDefault();
  }
  // Some browsers press a button when the key goes down, and others when it comes up.
  window.addEventListener('keydown', handleKey, true);
  window.addEventListener('keyup', handleKey, true);
}
