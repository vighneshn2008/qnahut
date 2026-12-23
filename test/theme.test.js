import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEME_PRESETS } from '../src/data/defaultTheme.js';
import { contrast, fromHsl, readingProblems, surprisePalette, toHsl } from '../src/utils/colour.js';
import { mergeTheme } from '../src/utils/theme.js';

test('colours survive a trip through hue, saturation and lightness', () => {
  for (const hex of ['#080B33', '#FFD23F', '#FFFFFF', '#000000', '#3DDC97', '#F0447A']) {
    assert.equal(fromHsl(...toHsl(hex)), hex);
  }
  assert.equal(Math.round(contrast('#000000', '#FFFFFF')), 21);
});

test('every ready-made look can be read', () => {
  for (const { name, colors } of THEME_PRESETS) {
    assert.deepEqual(
      readingProblems(colors).map(({ message }) => message),
      [],
      name,
    );
  }
});

test('Surprise me always gives a palette that can be read', () => {
  for (let i = 0; i < 300; i += 1) {
    const colors = { ...THEME_PRESETS[0].colors, ...surprisePalette() };
    assert.deepEqual(readingProblems(colors), []);
  }
});

test('Fix it makes unreadable colours readable', () => {
  const colors = { ...THEME_PRESETS[0].colors, textPrimary: '#222255', accentPrimary: '#101040' };
  const problems = readingProblems(colors);
  assert.equal(problems.length, 2);
  const fixed = Object.assign({}, colors, ...problems.map(({ fix }) => fix));
  assert.deepEqual(readingProblems(fixed), []);
});

test('a shared theme with broken colours falls back to working ones', () => {
  const { colors } = mergeTheme({ colors: { bgVoid: 'red;}', accentPrimary: '#123456' } });
  assert.equal(colors.bgVoid, THEME_PRESETS[0].colors.bgVoid);
  assert.equal(colors.accentPrimary, '#123456');
});
