import { test } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { importQuizPackage } from '../src/utils/quizPackage.js';

test('imported media keeps its type, and the quiz gets a fresh id', async () => {
  const zip = new JSZip();
  zip.file('media/a.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>');
  zip.file(
    'quiz.json',
    JSON.stringify({
      quiz: { id: 'old', name: 'N', questions: [{ id: 'a', mediaFile: 'media/a.svg' }] },
    }),
  );
  const file = new File([await zip.generateAsync({ type: 'uint8array' })], 'n.zip');
  const { quiz } = await importQuizPackage(file);
  assert.match(quiz.questions[0].mediaData, /^data:image\/svg\+xml;base64,/);
  assert.notEqual(quiz.id, 'old');
  assert.equal(quiz.modes.defaultTimer, 30);
});
