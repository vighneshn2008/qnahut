let context = null;

function play(voices) {
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  context ||= new AudioCtor();
  if (context.state === 'suspended') context.resume().catch(() => {});
  const now = context.currentTime;
  for (const [type, from, to, level, start, length] of voices) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now + start);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + start + length);
    gain.gain.setValueAtTime(0.0001, now + start);
    gain.gain.exponentialRampToValueAtTime(level, now + start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now + start);
    oscillator.stop(now + start + length);
  }
}

/** The thump and bell of a studio buzzer. */
export function playBuzzerHit() {
  play([
    ['sine', 170, 48, 0.5, 0, 0.24],
    ['triangle', 880, 872, 0.16, 0.02, 0.7],
    ['sine', 1320, 1312, 0.09, 0.02, 0.9],
  ]);
}

/** A rising chime for a right answer. */
export function playCorrect() {
  play([
    ['triangle', 523, 523, 0.14, 0, 0.35],
    ['triangle', 659, 659, 0.14, 0.09, 0.35],
    ['triangle', 784, 784, 0.14, 0.18, 0.4],
    ['triangle', 1047, 1047, 0.17, 0.27, 0.9],
  ]);
}

/** Two low, falling notes for a wrong answer. */
export function playWrong() {
  play([
    ['sawtooth', 208, 196, 0.09, 0, 0.26],
    ['triangle', 208, 196, 0.2, 0, 0.26],
    ['sawtooth', 156, 131, 0.09, 0.28, 0.6],
    ['triangle', 156, 131, 0.22, 0.28, 0.6],
  ]);
}

let customBuzz = null;

/** The buzz heard in the room: the host's own sound if there is one. */
export function playBuzz(soundUrl) {
  if (!soundUrl) {
    playBuzzerHit();
    return;
  }
  if (customBuzz?.src !== soundUrl) customBuzz = new Audio(soundUrl);
  customBuzz.currentTime = 0;
  customBuzz.play().catch(playBuzzerHit);
}

/** Two quick notes as a team is introduced. */
export function playSting() {
  play([
    ['triangle', 392, 392, 0.12, 0, 0.22],
    ['triangle', 587, 587, 0.14, 0.12, 0.6],
  ]);
}

/** A snare-like roll that builds for `seconds` before a place is announced. */
export function playDrumRoll(seconds) {
  const hits = Math.round(seconds * 17);
  play(
    Array.from({ length: hits }, (_, i) => [
      'triangle',
      150 + (i % 2) * 24,
      70,
      0.03 + (i / hits) * 0.13,
      (i / hits) * seconds,
      0.075,
    ]),
  );
}

/** The winners' fanfare. */
export function playFanfare() {
  play([
    ['sawtooth', 392, 392, 0.05, 0, 0.18],
    ['sawtooth', 392, 392, 0.05, 0.2, 0.12],
    ['sawtooth', 523, 523, 0.06, 0.34, 0.4],
    ['triangle', 659, 659, 0.14, 0.72, 0.4],
    ['triangle', 784, 784, 0.15, 1.02, 1.6],
    ['triangle', 1047, 1047, 0.13, 1.02, 1.8],
    ['triangle', 523, 523, 0.13, 1.02, 1.6],
  ]);
}
