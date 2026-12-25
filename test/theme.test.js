import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_EFFECTS,
  DEFAULT_THEME,
  EFFECT_OPTIONS,
  FONT_SETS,
  THEME_PRESETS,
} from '../src/data/defaultTheme.js';
import { contrast, fromHsl, inkOn, readingProblems, toHsl } from '../src/utils/colour.js';
import {
  applyPreset,
  energyOf,
  lampColour,
  mergeTheme,
  paperColours,
  themeToCssVars,
} from '../src/utils/theme.js';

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

test('the buzzer is round in every ready-made look', () => {
  for (const { name, effects } of THEME_PRESETS)
    assert.ok(['dome', 'ring', 'steel'].includes(effects.buzzer), name);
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

test('Delete and error messages can be read in every look', () => {
  const words = (colors) => themeToCssVars({ ...DEFAULT_THEME, colors })['--color-secondary-text'];
  for (const { name, colors } of THEME_PRESETS)
    assert.ok(contrast(words(colors), colors.bgPanel) >= 4.5, name);
  // The usual look keeps its own red, and a dark blue on plum gets lighter.
  assert.equal(words(DEFAULT_THEME.colors), DEFAULT_THEME.colors.accentSecondary);
  const plum = { ...DEFAULT_THEME.colors, accentSecondary: '#2069E0', bgPanel: '#2B1246' };
  assert.ok(contrast(plum.accentSecondary, plum.bgPanel) < 4);
  assert.ok(contrast(words(plum), plum.bgPanel) >= 4.5);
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

test('there are at least six choices for everything, and each does something', () => {
  assert.ok(FONT_SETS.length >= 6);
  assert.ok(THEME_PRESETS.length >= 6);
  for (const [name, options] of Object.entries(EFFECT_OPTIONS)) {
    const values = options.map(([value]) => value);
    assert.ok(values.length >= 6, name);
    assert.equal(new Set(values).size, values.length, name);
    assert.equal(new Set(options.map(([, label]) => label)).size, values.length, name);
    assert.ok(values.includes(DEFAULT_EFFECTS[name]), name);
    for (const value of values)
      assert.equal(mergeTheme({ effects: { [name]: value } }).effects[name], value);
    assert.equal(
      mergeTheme({ effects: { [name]: 'mirror' } }).effects[name],
      DEFAULT_EFFECTS[name],
    );
  }
  const { colors } = THEME_PRESETS[0];
  const lights = EFFECT_OPTIONS.lights.map(([value]) => lampColour(colors, value));
  assert.equal(new Set(lights).size, lights.length);
  const papers = EFFECT_OPTIONS.paper.map(([paper]) => paperColours(colors, { paper }).join());
  assert.equal(new Set(papers).size, papers.length);
  const amounts = EFFECT_OPTIONS.motion.map(([motion]) => energyOf({ motion }));
  assert.deepEqual(
    amounts,
    [...amounts].sort((a, b) => a - b),
  );
  assert.equal(new Set(amounts).size, amounts.length);
  const [calm, medium, full] = ['calm', 'medium', 'full'].map((motion) => energyOf({ motion }));
  assert.equal(medium, (calm + full) / 2, 'Medium is right in the middle');
});

test('the lights and the confetti keep to one colour', () => {
  for (const { name, colors } of THEME_PRESETS) {
    for (const [lights] of EFFECT_OPTIONS.lights) {
      const color = lampColour(colors, lights);
      assert.ok(lights === 'warm' ? !color : /^#[\da-f]{6}$/i.test(color), `${name}: ${lights}`);
    }
  }
  for (const [paper] of EFFECT_OPTIONS.paper.filter(([value]) => value !== 'theme')) {
    const hues = paperColours(THEME_PRESETS[0].colors, { paper })
      .map(toHsl)
      .filter(([, saturation]) => saturation > 0.3)
      .map(([hue]) => (hue + 180) % 360);
    assert.ok(Math.max(0, ...hues) - Math.min(360, ...hues) < 20, `${paper}: ${hues}`);
  }
});

test('a theme from before there were so many choices looks as it did', () => {
  const old = { background: 'aurora', surface: 'solid', entrance: 'rise', buzzer: 'ring' };
  // The spotlights had a switch then, and sliding in was a way for questions to appear.
  const { effects } = mergeTheme({ effects: { ...old, spotlights: false, glow: 40 } });
  assert.deepEqual(effects, { ...DEFAULT_EFFECTS, ...old, glow: 40 });
  assert.equal(mergeTheme({ effects: { entrance: 'slide' } }).effects.entrance, 'flip');
});

test('another look leaves the movement and the sounds as they were', () => {
  const theme = mergeTheme({ effects: { motion: 'gentle', sounds: 'quiet' } });
  for (const preset of THEME_PRESETS) {
    const { effects } = applyPreset(theme, preset);
    assert.deepEqual([effects.motion, effects.sounds], ['gentle', 'quiet'], preset.name);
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
