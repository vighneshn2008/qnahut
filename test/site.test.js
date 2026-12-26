import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinLink, scannedLink } from '../site/join/joinLink.js';
import { GUIDES, guideLink, renderGuide, slug } from '../site/markdown.js';
import { cardLink, readCard } from '../src/utils/joinPage.js';
import { readingProblems } from '../src/utils/colour.js';
import { mergeTheme } from '../src/utils/theme.js';

test('the website only sends teams to an address on their own network', () => {
  assert.equal(joinLink('192.168.1.20:3000', ' 1001 '), 'http://192.168.1.20:3000/join#code=1001');
  assert.equal(joinLink('http://10.0.0.5/join', ''), 'http://10.0.0.5:3000/join');
  assert.equal(joinLink('QNAHUT.local/join', '1001'), 'http://qnahut.local:3000/join#code=1001');
  assert.equal(joinLink('qnahut-2.local:3300', ''), 'http://qnahut-2.local:3300/join');
  for (const wrong of ['other.local', 'qnahut.local.example.com', 'qnahut.local:99999']) {
    assert.equal(joinLink(wrong, '1'), null, wrong);
  }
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

test('a table card tells the join page its team, and nothing else does', () => {
  const team = { name: 'Café & Co #1', code: '10 01', email: 'x@example.com', score: 5 };
  const link = cardLink(team);
  assert.deepEqual(readCard(link), { team: 'Café & Co #1', code: '10 01' });
  // Browsers never send what comes after '#'.
  assert.equal(new URL(link).search, '');
  assert.ok(!link.includes('example.com'));
  for (const wrong of ['hello', 'https://example.com/#code=1', 'https://example.com/join.html']) {
    assert.equal(readCard(wrong), null, wrong);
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

test('every theme in the theme guide works as it is written', () => {
  const themes = [...doc('themes.md').matchAll(/```json\n([\s\S]+?)```/g)];
  assert.ok(themes.length > 4);
  for (const [, json] of themes) {
    const theme = JSON.parse(json);
    const merged = mergeTheme(theme);
    // What it leaves out is filled in. What it says stays as it is.
    for (const [part, value] of Object.entries(theme)) {
      const whole = typeof value === 'object' ? { ...merged[part], ...value } : value;
      assert.deepEqual(merged[part], whole, `${theme.name}: ${part}`);
    }
    assert.deepEqual(readingProblems(merged.colors), [], theme.name);
  }
});
