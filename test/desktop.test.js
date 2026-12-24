import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const at = (name) => new URL(`../${name}`, import.meta.url);

test('the desktop app packs the libraries it loads itself, and no others', () => {
  // Vite already puts what the pages use into dist. As a dependency, it is packed twice.
  const files = ['server', 'electron'].flatMap((folder) =>
    readdirSync(at(folder)).map((name) => `${folder}/${name}`),
  );
  const loaded = new Set();
  for (const file of files) {
    const code = readFileSync(at(file), 'utf8');
    for (const [, name] of code.matchAll(/(?:from |import\(|require\()'([^.:'][^:']*)'/g))
      loaded.add(name);
  }
  loaded.delete('electron');
  const { dependencies } = JSON.parse(readFileSync(at('package.json'), 'utf8'));
  assert.deepEqual([...loaded].sort(), Object.keys(dependencies).sort());
});
