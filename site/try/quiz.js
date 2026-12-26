import { createEmptyQuiz, createQuestion, createTeam } from '../../src/utils/quizFactory.js';
import { DEFAULT_THEME } from '../../src/data/defaultTheme.js';
import charminar from './charminar.webp';
import tajMahal from './taj-mahal.webp';

// Whole addresses, because the screens show them from other places than this page.
const picture = (file) => new URL(file, window.location.href).href;

const QUESTIONS = [
  { text: 'Which is the national bird of India?', answer: 'The peacock' },
  {
    type: 'image',
    text: 'Which monument is this, and which city is it in?',
    mediaData: picture(tajMahal),
    answer: 'The Taj Mahal, Agra',
  },
  {
    type: 'html',
    preset: 'whoami',
    text: 'Who am I?',
    data: {
      clues: [
        { text: 'On a sea voyage in 1921 I asked why the sea is blue' },
        { text: 'My discovery is about what happens to light when it scatters' },
        { text: 'National Science Day marks the day I made it' },
        { text: 'I won the Nobel Prize in Physics in 1930' },
      ],
      drop: 10,
    },
    pointsCorrect: 40,
    answer: 'C. V. Raman',
  },
  { text: 'Which is the largest state in India by area?', answer: 'Rajasthan' },
  {
    type: 'image-only',
    text: 'Name this monument',
    mediaData: picture(charminar),
    fullscreenMedia: true,
    answer: 'Charminar, Hyderabad',
  },
  { text: 'On the banks of which river does Varanasi stand?', answer: 'The Ganga' },
];

/** The short quiz that is being played on the Try it page. */
export const createTryQuiz = () => ({
  ...createEmptyQuiz(),
  id: 'quiz-try',
  name: 'The Great India Quiz',
  theme: DEFAULT_THEME,
  teams: [
    { ...createTeam('Night Owls', '1001'), members: ['woman', 'man'] },
    { ...createTeam('Monsoon Crew', '1002'), members: ['woman', 'woman'] },
    { ...createTeam('Chai Break', '1003'), members: ['man', 'woman'] },
  ],
  questions: QUESTIONS.map((question) => createQuestion(question)),
});
