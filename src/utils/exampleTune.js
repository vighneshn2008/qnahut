const RATE = 8000;
const BEAT = 0.42;
// Semitones above middle C, and beats.
const TUNE = '0 0 7 7 9 9 7: 5 5 4 4 2 2 0: 7 7 5 5 4 4 2: 7 7 5 5 4 4 2:'.split(' ');

/** A short, copyright-free tune as a WAV data URL, for trying things out. */
export function exampleTune() {
  const notes = TUNE.map((note) => ({
    pitch: parseInt(note, 10),
    beats: note.endsWith(':') ? 2 : 1,
  }));
  const samples = [];
  for (const { pitch, beats } of notes) {
    const frequency = 261.63 * 2 ** (pitch / 12);
    const length = Math.round(RATE * BEAT * beats);
    for (let i = 0; i < length; i += 1) {
      const time = i / RATE;
      const fade = Math.min(1, i / 60) * Math.exp(-3.2 * time);
      const wave = Math.sin(2 * Math.PI * frequency * time);
      const overtone = 0.3 * Math.sin(4 * Math.PI * frequency * time);
      samples.push(128 + Math.round(90 * fade * (wave + overtone)));
    }
  }

  const bytes = new Uint8Array(44 + samples.length);
  const header = new DataView(bytes.buffer);
  const text = (at, value) =>
    [...value].forEach((c, i) => header.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  header.setUint32(4, 36 + samples.length, true);
  text(8, 'WAVEfmt ');
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true); // plain samples
  header.setUint16(22, 1, true); // one channel
  header.setUint32(24, RATE, true);
  header.setUint32(28, RATE, true);
  header.setUint16(32, 1, true);
  header.setUint16(34, 8, true); // bits per sample
  text(36, 'data');
  header.setUint32(40, samples.length, true);
  bytes.set(samples, 44);

  let binary = '';
  for (let i = 0; i < bytes.length; i += 4096) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 4096));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}
