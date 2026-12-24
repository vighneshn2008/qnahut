/** The demo's sound question, worked out from scratch: a drone. */

const RATE = 16000;

function wav(samples) {
  const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0.001);
  const file = Buffer.alloc(44 + samples.length);
  file.write('RIFF', 0);
  file.writeUInt32LE(36 + samples.length, 4);
  file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20); // plain samples
  file.writeUInt16LE(1, 22); // one channel
  file.writeUInt32LE(RATE, 24);
  file.writeUInt32LE(RATE, 28);
  file.writeUInt16LE(1, 32);
  file.writeUInt16LE(8, 34); // bits per sample
  file.write('data', 36);
  file.writeUInt32LE(samples.length, 40);
  samples.forEach((value, i) => file.writeUInt8(Math.round(128 + (value / peak) * 118), 44 + i));
  return `data:audio/wav;base64,${file.toString('base64')}`;
}

/** Pa, Sa, Sa, low Sa, over and over: strings that keep ringing into each other. */
function tanpura(seconds = 16) {
  const out = new Array(seconds * RATE).fill(0);
  const pluck = (at, frequency) => {
    const length = Math.min(out.length - at, RATE * 5);
    for (let n = 1; n <= 22 && n * frequency < RATE / 2; n += 1) {
      // The curved bridge: high overtones bloom a moment after the pluck.
      const bloom = 0.04 + n * 0.022;
      const level = 1 / n ** 0.75;
      for (let i = 0; i < length; i += 1) {
        const time = i / RATE;
        const envelope = (1 - Math.exp(-time / bloom)) * Math.exp(-time * (0.55 + n * 0.05));
        out[at + i] += level * envelope * Math.sin(2 * Math.PI * frequency * n * time);
      }
    }
  };
  const strings = [98, 130.81, 130.81, 65.41];
  for (let beat = 0; beat * 0.85 < seconds - 1; beat += 1) {
    pluck(Math.round(beat * 0.85 * RATE), strings[beat % 4]);
  }
  const fadeFrom = out.length - RATE;
  return wav(out.map((v, i) => (i < fadeFrom ? v : (v * (out.length - i)) / RATE)));
}

export const SOUNDS = { tanpura: tanpura() };
