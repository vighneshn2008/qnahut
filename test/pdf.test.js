import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pdfOf } from '../src/utils/pdf.js';

test('a PDF has an A4 page for every picture, and its table points at every object', async () => {
  const picture = { bytes: new Uint8Array([0xff, 0xd8, 0, 200, 0xff, 0xd9]), width: 4, height: 6 };
  const pdf = pdfOf([picture, picture, picture]);
  assert.equal(pdf.type, 'application/pdf');
  // One character for each byte, so that places in the text are places in the file.
  const text = Buffer.from(await pdf.arrayBuffer()).toString('latin1');

  assert.equal(text.match(/\/Type \/Page /g).length, 3);
  assert.equal(text.match(/\/MediaBox \[0 0 595\.28 841\.89\]/g).length, 3);
  assert.match(text, /\/Count 3 /);

  const table = Number(text.match(/startxref\n(\d+)/)[1]);
  assert.equal(text.slice(table, table + 4), 'xref');
  const starts = [...text.slice(table).matchAll(/^(\d{10}) 00000 n $/gm)].map((row) => +row[1]);
  assert.equal(starts.length, 11);
  starts.forEach((start, i) => assert.ok(text.slice(start).startsWith(`${i + 1} 0 obj\n`)));
});
