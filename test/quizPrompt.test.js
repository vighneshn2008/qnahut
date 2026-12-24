import { test } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { itemProblem } from '../src/components/builder/itemKinds.js';
import { EFFECT_OPTIONS, FONT_SETS } from '../src/data/defaultTheme.js';
import { PROMPT_EXAMPLE, QUIZ_PROMPT } from '../src/data/quizPrompt.js';
import { PRESETS } from '../src/live/presets.js';
import { readingProblems } from '../src/utils/colour.js';
import { ITEM_TYPES } from '../src/utils/quizFactory.js';
import { importQuizPackage } from '../src/utils/quizPackage.js';
import { quizInText } from '../src/utils/writtenQuiz.js';

const asFile = (value) => new File([JSON.stringify(value)], 'quiz.json');
const open = (questions, theme) => importQuizPackage(asFile({ quiz: { questions }, theme }));

test('the example in the prompt opens as a quiz that is ready to play', async () => {
  const zip = new JSZip();
  // Some zip tools put everything inside a folder.
  zip.file('Office/quiz.json', JSON.stringify(PROMPT_EXAMPLE));
  zip.file('Office/media/slide-05.jpg', 'picture');
  const file = new File([await zip.generateAsync({ type: 'uint8array' })], 'Office.qnahutpkg.zip');
  const { quiz, theme } = await importQuizPackage(file);

  assert.equal(quiz.questions.length, PROMPT_EXAMPLE.quiz.questions.length);
  for (const item of quiz.questions) assert.equal(itemProblem(item), '', item.text);
  assert.equal(new Set(quiz.questions.map(({ id }) => id)).size, quiz.questions.length);

  const find = (text) => quiz.questions.find((item) => item.text.startsWith(text));
  assert.equal(find('Welcome').isSlide, true);
  assert.deepEqual([find('Name this').round, find('Name this').roundName], [1, 'Space']);
  assert.match(find('Name this').mediaData, /^data:image\/jpeg;base64,/);
  assert.equal(find('Which planet').modes.passOn, 'next');
  assert.equal(find('Which of these').modes.requireTextAnswer, true);
  assert.equal(find('Who directed').modes.pounce, true);
  assert.equal(find('Who directed').modes.pounceRight, 20);
  assert.equal(find('What connects').data.clues[1].text, 'Butterflies');
  assert.equal(find('Rapid fire 1').preset, 'rapid');
  assert.equal(find('How tall').tiebreaker, true);

  assert.deepEqual(readingProblems(theme.colors), []);
  assert.equal(theme.fonts.display, FONT_SETS[0].display);
  assert.equal(quiz.teams.length, 6);
});

test('the prompt names every kind of question, game and font there is', () => {
  for (const type of ITEM_TYPES.filter((name) => name !== 'html')) {
    assert.ok(QUIZ_PROMPT.includes(`"${type}"`), type);
  }
  for (const game of Object.keys(PRESETS)) assert.ok(QUIZ_PROMPT.includes(`"${game}"`), game);
  for (const { label } of FONT_SETS) assert.ok(QUIZ_PROMPT.includes(label), label);
  for (const [name, options] of Object.entries(EFFECT_OPTIONS)) {
    const line = QUIZ_PROMPT.split(`"${name}" is `)[1].split('.')[0];
    assert.deepEqual(
      line.split(/, | or /),
      options.map(([value]) => value),
      name,
    );
  }
});

test('an answer is found inside the words and code block around it', () => {
  const answer = `Here it is:\n\`\`\`json\n${JSON.stringify(PROMPT_EXAMPLE)}\n\`\`\`\nI made 3 rounds.`;
  assert.deepEqual(quizInText(answer), PROMPT_EXAMPLE);
  assert.equal(quizInText(JSON.stringify(PROMPT_EXAMPLE.quiz)).quiz.name, 'Office Quiz Night');
  assert.throws(() => quizInText('Sorry, I cannot open that file.'), /no quiz/);
  assert.throws(() => quizInText('{ "quiz": { "questions": [ {'), /cut off/);
  assert.throws(() => quizInText('{ "quiz": { "questions": [] } }'), /no questions/);
});

test('mistakes in a written quiz fall back to the usual values', async () => {
  const { quiz, theme } = await open(
    [
      { type: 'multiple-choice', text: 'A?', answer: 7, timer: 'soon', pointsWrong: '-3' },
      { type: 'image', text: 'B?', answer: 'b', mediaFile: 'media/gone.jpg' },
      { game: 'order', data: { items: ['one', 'two', 'three'] } },
      { game: 'blur', answer: 'x', data: { image: 'media/gone.jpg' } },
      { game: 'grid', data: { columns: 'none' } },
    ],
    { colors: { bgVoid: '#101010', textPrimary: '#222222' }, font: 'Comic Sans' },
  );
  const [first, picture, order, blur, grid] = quiz.questions;
  assert.deepEqual(
    [first.type, first.answer, first.timer, first.pointsWrong],
    ['text', '7', 30, -3],
  );
  assert.equal(itemProblem(picture), 'Add a picture.');
  assert.equal(order.answer, 'one, two, three');
  assert.equal(itemProblem(blur), 'Add a picture.');
  assert.ok(itemProblem(grid));
  assert.deepEqual(readingProblems(theme.colors), []);
});
