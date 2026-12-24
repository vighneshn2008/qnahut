import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEME_PRESETS } from '../src/data/defaultTheme.js';
import { contrast, fromHsl, inkOn, readingProblems, toHsl } from '../src/utils/colour.js';
import { applyPreset, mergeTheme, themeToCssVars } from '../src/utils/theme.js';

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

test('a team name can be read on the buzz colour of every look', () => {
  for (const { name, colors } of THEME_PRESETS) {
    const ink = inkOn(colors.accentSecondary, colors.bgVoid);
    assert.ok(contrast(ink, colors.accentSecondary) >= 3, name);
  }
  assert.equal(inkOn('#D01010', '#080B33'), '#FFFFFF');
  assert.equal(inkOn('#FFD23F', '#080B33'), '#080B33');
  // Somebody's light theme: its background is no better than white.
  assert.equal(inkOn('#FFD23F', '#F4F4FF'), '#000000');
});

test('Fix it makes unreadable colours readable', () => {
  const colors = { ...THEME_PRESETS[0].colors, textPrimary: '#222255', accentPrimary: '#101040' };
  const problems = readingProblems(colors);
  assert.equal(problems.length, 2);
  const fixed = Object.assign({}, colors, ...problems.map(({ fix }) => fix));
  assert.deepEqual(readingProblems(fixed), []);
});

test('an effect that is switched off stays off in every look', () => {
  // Only true and false count, and everything a theme doesn't mention is on.
  const theme = mergeTheme({ effects: { fire: false, smoke: 'off', confetti: 0 } });
  const { fire, smoke, confetti, sparks } = theme.effects;
  assert.deepEqual([fire, smoke, confetti, sparks], [false, true, true, true]);
  for (const preset of THEME_PRESETS) {
    const { effects } = applyPreset(theme, preset);
    assert.deepEqual(effects, { ...preset.effects, fire: false }, preset.name);
  }
});

test('tick boxes and other parts of the browser are dark on a dark page', () => {
  for (const preset of THEME_PRESETS)
    assert.equal(themeToCssVars(mergeTheme(preset))['--scheme'], 'dark', preset.name);
  const light = mergeTheme({ colors: { bgVoid: '#F4F4FF', textPrimary: '#101030' } });
  assert.equal(themeToCssVars(light)['--scheme'], 'light');
});

test('a shared theme with broken colours falls back to working ones', () => {
  const { colors } = mergeTheme({ colors: { bgVoid: 'red;}', accentPrimary: '#123456' } });
  assert.equal(colors.bgVoid, THEME_PRESETS[0].colors.bgVoid);
  assert.equal(colors.accentPrimary, '#123456');
});
