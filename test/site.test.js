import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinLink, scannedLink } from '../site/joinLink.js';
import { GUIDES, guideLink, renderGuide, slug } from '../site/markdown.js';
import { readingProblems } from '../src/utils/colour.js';
import { mergeTheme } from '../src/utils/theme.js';

test('the website only sends teams to an address on their own network', () => {
  assert.equal(joinLink('192.168.1.20:3000', ' 1001 '), 'http://192.168.1.20:3000/join#code=1001');
  assert.equal(joinLink('http://10.0.0.5/join', ''), 'http://10.0.0.5:3000/join');
  for (const wrong of ['example.com', '8.8.8.8', '192.168.1.300', '10.0.0.1:99999', '']) {
    assert.equal(joinLink(wrong, '1'), null, wrong);
  }
});

test('the scanner follows codes of a quiz on the same network and nothing else', () => {
  const code = 'http://192.168.1.20:3000/join?quiz=quiz-demo#code=1001';
  assert.equal(scannedLink(code), code);
  for (const wrong of [
    'https://example.com/join#code=1',
    'http://192.168.1.20.example.com/join',
    'http://192.168.1.20:3000@example.com/join',
    'http://192.168.1.20:3000/admin',
    'javascript:alert(1)',
    'hello',
  ]) {
    assert.equal(scannedLink(wrong), null, wrong);
  }
});

const doc = (file) => readFileSync(new URL(`../docs/${file}`, import.meta.url), 'utf8');

test('every link inside the guides leads somewhere', () => {
  for (const file of [...Object.keys(GUIDES), 'esp32-buzzer.md']) {
    for (const [, href] of doc(file).matchAll(/\]\(([^)]+)\)/g)) {
      if (/^https?:/.test(href)) continue;
      const [other, hash] = href.split('#');
      assert.ok(existsSync(new URL(`../docs/${other}`, import.meta.url)), `${file}: ${href}`);
      const headings = [...doc(other || file).matchAll(/^#+ (.+)$/gm)].map(([, text]) =>
        slug(text),
      );
      if (hash) assert.ok(headings.includes(hash), `${file}: ${href}`);
    }
    assert.ok(renderGuide(doc(file)).sections.length > 3);
  }
  assert.equal(guideLink('themes.md#colours'), 'themes.html#colours');
});

test('the theme in the theme guide works as it is written', () => {
  const [, json] = /```json\n([\s\S]+?)```/.exec(doc('themes.md'));
  const theme = JSON.parse(json);
  const { effects, ...rest } = mergeTheme(theme);
  assert.deepEqual(
    { ...rest, effects: { ...effects, surface: undefined } },
    {
      ...theme,
      effects: { ...theme.effects, surface: undefined },
    },
  );
  assert.deepEqual(readingProblems(theme.colors), []);
});
