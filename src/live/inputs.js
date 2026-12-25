/**
 * The settings of somebody's own HTML question. They are filled in beside the
 * answer, and its script reads them as `qnahut.data.name`.
 */
export const INPUT_KINDS = [
  ['number', 'Number'],
  ['text', 'Text'],
  ['list', 'List'],
  ['yesno', 'Yes or no'],
];

/** What a setting begins with. */
export const blankInput = (name = '', kind = 'number') => ({
  name,
  kind,
  value: { number: 3, yesno: true }[kind] ?? '',
});

const isName = (name) => /^[a-z_$][\w$]*$/i.test(name || '') && name !== '__proto__';
const isPlainNumber = (text) => text !== '' && String(Number(text)) === text;

/** One line for each entry. A list of nothing but numbers holds numbers. */
function listOf(value) {
  const lines = String(value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.every(isPlainNumber) ? lines.map(Number) : lines;
}

const READ = {
  number: (value) => Number(value) || 0,
  text: (value) => String(value ?? ''),
  list: listOf,
  yesno: (value) => value === true,
};

/** The settings as the script gets them: { times: 3, words: ['Red', 'Blue'] }. */
export function inputsData(inputs) {
  const usable = (inputs || []).filter(({ name, kind }) => isName(name) && READ[kind]);
  return Object.fromEntries(usable.map(({ name, kind, value }) => [name, READ[kind](value)]));
}

/** What is wrong with the names, or an empty string. */
export function inputsProblem(inputs) {
  const names = (inputs || []).map(({ name }) => name);
  if (names.some((name) => !name)) return 'Every setting needs a name.';
  const wrong = names.find((name) => !isName(name));
  if (wrong) return `“${wrong}” can’t be a name. Use letters and numbers, without spaces.`;
  const twice = names.find((name, i) => names.indexOf(name) !== i);
  return twice ? `Two settings are called “${twice}”.` : '';
}

/** Settings that the code asks for and nobody has added yet. */
export function missingInputs(html, inputs) {
  const code = html || '';
  const found = [...code.matchAll(/qnahut\.data\.([a-z_$][\w$]*)/gi)].map(([, name]) => name);
  // const { times = 3, words } = qnahut.data
  for (const [, inside] of code.matchAll(/\{([^{}]*)\}\s*=\s*qnahut\.data\b(?!\.)/g)) {
    const names = inside.replace(/\[[^\]]*\]|'[^']*'|"[^"]*"/g, '').split(',');
    found.push(...names.map((part) => part.split(/[=:]/)[0].trim()).filter(isName));
  }
  const there = new Set((inputs || []).map(({ name }) => name));
  return [...new Set(found)].filter((name) => !there.has(name));
}

/** Settings as a file may give them: our own rows, or simply { times: 3 }. */
export function readInputs(given) {
  if (Array.isArray(given)) return given.filter((input) => input && READ[input.kind]);
  if (!given || typeof given !== 'object') return [];
  return Object.entries(given).map(([name, value]) => {
    if (Array.isArray(value)) return { name, kind: 'list', value: value.join('\n') };
    if (typeof value === 'number') return { name, kind: 'number', value };
    if (typeof value === 'boolean') return { name, kind: 'yesno', value };
    return { name, kind: 'text', value: String(value ?? '') };
  });
}
