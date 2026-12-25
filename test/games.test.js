import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KIND_GROUPS, itemContents } from '../src/components/builder/itemKinds.js';
import { layCrossword, lettersOf } from '../src/live/crossword.js';
import { inputsData, inputsProblem, missingInputs } from '../src/live/inputs.js';
import { PRESETS, presetProblem, startPreset } from '../src/live/presets.js';
import { importQuizPackage } from '../src/utils/quizPackage.js';
import { webVideo } from '../src/utils/webVideo.js';

const clues = (...list) => list.map((a) => ({ q: `Clue for ${a}`, a }));

test('every ready-made game is in the gallery, and its example can be played', () => {
  const shown = KIND_GROUPS.flatMap(({ kinds }) => kinds.map(({ key }) => key));
  for (const [key, preset] of Object.entries(PRESETS)) {
    assert.ok(shown.includes(`preset:${key}`), key);
    if (preset.example) {
      assert.equal(presetProblem({ ...startPreset(key), ...preset.example() }), '', key);
    }
  }
});

test('a crossword lays itself out, and words only touch where they cross', () => {
  const pairs = clues('Samosa', 'Dosa', 'Idli', 'Raita', 'Naan', 'Dal', 'Masala chai');
  const puzzle = layCrossword(pairs);
  assert.deepEqual(puzzle, layCrossword(pairs));
  assert.deepEqual(puzzle.left, []);
  assert.equal(puzzle.words.length, pairs.length);

  const squares = new Map();
  for (const { row, column, down, letters } of puzzle.words) {
    letters.forEach((letter, i) => {
      const [r, c] = down ? [row + i, column] : [row, column + i];
      assert.ok(r >= 0 && c >= 0 && r < puzzle.rows && c < puzzle.columns);
      assert.equal(squares.get(`${r},${c}`) ?? letter, letter);
      squares.set(`${r},${c}`, letter);
    });
  }
  // Reading every row and column gives the words back, and nothing by accident.
  const read = [];
  for (const [rows, columns, at] of [
    [puzzle.rows, puzzle.columns, (r, c) => `${r},${c}`],
    [puzzle.columns, puzzle.rows, (r, c) => `${c},${r}`],
  ]) {
    for (let r = 0; r < rows; r += 1) {
      const line = Array.from({ length: columns }, (_, c) => squares.get(at(r, c)) || ' ').join('');
      read.push(...line.split(' ').filter((word) => word.length > 1));
    }
  }
  assert.deepEqual(read.sort(), pairs.map(({ a }) => lettersOf(a).join('')).sort());
});

test('a word that crosses nothing is named', () => {
  assert.deepEqual(layCrossword(clues('Sun', 'Moon', 'Sky', 'Fib')).left.length, 1);
  const item = { ...startPreset('crossword'), data: { words: clues('Cat', 'Dog') } };
  assert.match(presetProblem(item), /No place to cross/);
});

test('YouTube and Vimeo links are found, and nothing else is', () => {
  const id = 'aqz-KE-bpKQ';
  for (const link of [
    `https://www.youtube.com/watch?v=${id}&t=1m30s`,
    `https://youtu.be/${id}?t=90`,
    `https://www.youtube.com/embed/${id}?start=90`,
  ]) {
    assert.match(webVideo(link).player, new RegExp(`/embed/${id}\\?.*&start=90$`), link);
  }
  assert.match(webVideo(`https://youtube.com/shorts/${id}`).player, new RegExp(id));
  assert.match(webVideo('https://vimeo.com/76979871').player, /video\/76979871\?/);
  assert.match(webVideo('https://vimeo.com/123456/abcdef1234').player, /&h=abcdef1234/);
  for (const link of [
    'https://example.com/film.mp4',
    'https://youtube.com.example.com/watch?v=aqz-KE-bpKQ',
    'https://www.youtube.com/watch?v="><script>',
    'data:video/mp4;base64,AAAA',
    'https://vimeo.com/about',
    null,
  ]) {
    assert.equal(webVideo(link), null, String(link));
  }
});

test('a written quiz can use the new games and a video on the web', async () => {
  const link = 'https://youtu.be/aqz-KE-bpKQ';
  const questions = [
    { game: 'choice', text: 'Which?', data: { items: ['Right', 'Wrong'] } },
    { game: 'closest', text: 'How tall?', data: { number: '330', unit: 'm' } },
    { game: 'zoom', text: 'What?', answer: 'x', data: { image: link, spot: 'middle' } },
    { type: 'video', text: 'Who?', answer: 'x', mediaFile: link },
  ];
  const file = new File([JSON.stringify({ quiz: { questions } })], 'quiz.json');
  const [choice, closest, zoom, video] = (await importQuizPackage(file)).quiz.questions;
  assert.equal(choice.answer, 'Right');
  assert.deepEqual([closest.answer, closest.modes.requireTextAnswer], ['330 m', true]);
  assert.deepEqual(zoom.data.spot, { x: 50, y: 50 });
  assert.equal(video.mediaData, link);
});

test('the wheel can carry questions, and older wheels still work', async () => {
  const old = { ...startPreset('wheel'), data: { items: [{ text: 'Sing' }, { text: 'Mime' }] } };
  assert.equal(presetProblem(old), '');
  assert.deepEqual(itemContents(old), ['Sing', 'Mime']);

  const items = [
    'Skip a turn',
    { text: 'Space', questions: [{ q: 'Red planet?', a: 'Mars' }, { q: ' ' }] },
  ];
  const file = new File(
    [JSON.stringify({ quiz: { questions: [{ game: 'wheel', text: 'Topic?', data: { items } }] } })],
    'quiz.json',
  );
  const [wheel] = (await importQuizPackage(file)).quiz.questions;
  assert.deepEqual(itemContents(wheel), ['Skip a turn', 'Space', 'Red planet? Mars']);
  const nameless = { ...wheel, data: { items: [{ text: '', questions: [{ q: 'A?', a: 'B' }] }] } };
  assert.match(presetProblem(nameless), /needs a name/);
});

test('the settings of an HTML question reach its script in the right shape', async () => {
  const inputs = [
    { name: 'times', kind: 'number', value: 5 },
    { name: 'city', kind: 'text', value: '007' },
    { name: 'words', kind: 'list', value: 'Red\n\n Blue ' },
    { name: 'scores', kind: 'list', value: '10\n-5\n2.5' },
    { name: 'codes', kind: 'list', value: '007\n8' },
    { name: 'loud', kind: 'yesno', value: true },
    { name: 'not a name', kind: 'number', value: 1 },
  ];
  assert.deepEqual(inputsData(inputs), {
    times: 5,
    city: '007',
    words: ['Red', 'Blue'],
    scores: [10, -5, 2.5],
    codes: ['007', '8'],
    loud: true,
  });
  assert.deepEqual(inputsData(undefined), {});
  assert.match(inputsProblem(inputs), /not a name/);
  assert.match(inputsProblem([inputs[0], inputs[0]]), /Two settings/);
  assert.equal(inputsProblem(inputs.slice(0, 6)), '');

  const code = `const { times = 3, list = ['a', 'b'] } = qnahut.data; qnahut.data.city + qnahut.data.speed`;
  assert.deepEqual(missingInputs(code, inputs), ['speed', 'list']);

  const question = { type: 'html', htmlContent: '<p>', inputs: { times: 2, words: ['A', 'B'] } };
  const file = new File([JSON.stringify({ quiz: { questions: [question] } })], 'quiz.json');
  const [html] = (await importQuizPackage(file)).quiz.questions;
  assert.deepEqual(inputsData(html.inputs), { times: 2, words: ['A', 'B'] });
});
