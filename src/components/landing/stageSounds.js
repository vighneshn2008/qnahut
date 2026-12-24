import { playSound } from '../../utils/sound.js';

// Moments whose sound has another name in sound.js, or needs to be told more.
const SOUND_OF = {
  hello: ['welcome'],
  slide: ['question'],
  buzz: ['buzz'],
  correct: ['correct', true],
  win: ['crown', 0, 0.9],
};
// Typing sounds like typing up to so many milliseconds between two keys.
const KEY_EVERY = 55;
let typedAt = 0;

/** What the stage of the website and the app's intro sounds like (see studioScene.js). */
export function playStageSound(moment, detail) {
  if (moment === 'type') {
    const now = performance.now();
    if (now - typedAt < KEY_EVERY) return;
    typedAt = now;
  }
  if (moment === 'join') playSound('join', detail + 1);
  else playSound(...(SOUND_OF[moment] || [moment, detail]));
}

/** For the app's home page, which opens every day: only rounds somebody asks for are heard. */
export function playAskedSound(moment, asked) {
  if (moment !== 'buzz' && moment !== 'correct') return;
  if (asked !== null && asked !== undefined) playStageSound(moment);
}
