import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { pack, readOldData } from '../src-tauri/old/read.js';

// Made by the Electron version itself.
const folder = fileURLToPath(new URL('./fixtures/electron-data', import.meta.url));
const { databases, settings } = readOldData(folder, 3385);
const rows = (name, store) =>
  databases.find((one) => one.name === name).stores.find((one) => one.name === store).rows;

test('quizzes of the Electron version are read, as they were last', () => {
  assert.deepEqual(
    rows('qnahut', 'quizzes').map(([key, quiz]) => [key, quiz.name]),
    [['quiz-old', 'My old quiz']],
  );
  assert.deepEqual(rows('qnahut-library', 'saved'), [
    ['big', { words: 'x😀é'.repeat(60000), list: [1, 2.5, -3, null, true] }],
  ]);
});

test('and so are its pictures and settings', () => {
  const [[key, picture]] = rows('qnahut-library', 'media');
  assert.equal(key, 'picture');
  assert.equal(picture.type, 'image/png');
  assert.deepEqual([...picture.bytes], [...new Uint8Array(3000).map((_, i) => i * 7)]);
  assert.equal(settings['old-setting'], 'naïve ✓');
  assert.equal(settings.plain, 'yes');
  assert.ok(!('gone' in settings));
});

test('the page gets it as one piece', () => {
  const bytes = pack({ databases: [], picture: { type: 'image/png', bytes: Buffer.from('abc') } });
  const start = 4 + bytes.readUInt32LE();
  const { picture } = JSON.parse(bytes.toString('utf8', 4, start));
  assert.deepEqual(picture, { $file: [0, 3], type: 'image/png' });
  assert.equal(bytes.toString('utf8', start), 'abc');
});

test('nothing to bring over is fine', () => {
  assert.deepEqual(readOldData(folder, 1), { databases: [], settings: {} });
});
