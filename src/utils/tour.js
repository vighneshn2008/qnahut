const KEY = 'qnahut:tour';

/**
 * How far the walkthrough has come on this computer: 'home', then 'desk', then nothing. It
 * begins after the intro of a new installation, or when asked for on the home page.
 */
export function tourStage() {
  try {
    return window.localStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
}

export function setTourStage(stage) {
  try {
    if (stage) window.localStorage.setItem(KEY, stage);
    else window.localStorage.removeItem(KEY);
  } catch {
    // Without storage there is no walkthrough by itself.
  }
}
