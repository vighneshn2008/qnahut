import { readFileSync } from 'node:fs';
import { presetAnswer, startPreset } from '../../src/live/presets.js';
import { DEFAULT_THEME } from '../../src/data/defaultTheme.js';
import {
  createEmptyQuiz,
  createQuestion,
  createSlide,
  createTeam,
} from '../../src/utils/quizFactory.js';
import { shadesOf } from '../../src/utils/colour.js';
import { mergeTheme } from '../../src/utils/theme.js';
import { PICTURES } from './pictures.mjs';
import { SOUNDS } from './sounds.mjs';

const video = (name) =>
  `data:video/webm;base64,${readFileSync(new URL(`./${name}.webm`, import.meta.url)).toString('base64')}`;

const words = (...list) => list.map((text) => ({ text }));

const pairs = (text) =>
  text
    .trim()
    .split('\n')
    .map((line) => {
      const [q, a] = line.split(' = ');
      return { q: q.trim(), a: a.trim() };
    });

/** A ready-made game with its blanks filled in. */
function game(preset, data, fields = {}) {
  const item = { ...startPreset(preset), ...fields, data };
  return { ...item, answer: presetAnswer(item) };
}

const NO_PENALTY = { pointsWrong: 0, allowPartial: false };

// A wrong answer isn't the end of the question. See "After a wrong answer" in the builder.
const REST_CAN_BUZZ = { modes: { passOn: 'open', passPoints: 5 } };
const NEXT_TEAM = { modes: { passOn: 'next', passPoints: 5 } };

const SNACK_HTML = `<h2>Which street snack is this?</h2>

<p data-step="1" data-points="30">You eat it whole, or it ends up on your shirt</p>
<p data-step="2" data-points="20">Kolkata calls it phuchka</p>
<p data-step="3" data-points="10">Delhi calls it gol gappa</p>

<h1 data-answer>Pani puri</h1>`;

const CITY_HTML = `<h2>Name the city of lakes</h2>
<h1 id="word"></h1>

<script>
  const word = 'UDAIPUR';

  qnahut.setup({
    steps: word.length,
    stepName: 'Letter',
    points: [40, 35, 30, 25, 20, 10, 5],
    freshStart: true,
    showsAnswer: true,
  });

  qnahut.onChange(({ step, revealed }) => {
    document.getElementById('word').textContent = [...word]
      .map((letter, i) => (revealed || i < step ? letter : '_'))
      .join(' ');
  });
</script>`;

const ROUNDS = [
  {
    name: 'Warm-up',
    body: 'Six easy ones. Nothing to lose.',
    items: [
      ['Which is the national bird of India?', 'The peacock'],
      ['Which city is called the Pink City?', 'Jaipur'],
      ['On the banks of which river does Varanasi stand?', 'The Ganga'],
      ['Which is the largest state in India by area?', 'Rajasthan'],
      ['Which state grows the most tea?', 'Assam'],
      ['In which year did India become independent?', '1947'],
    ].map(([text, answer]) => ({ text, answer, timer: 20, ...NO_PENALTY })),
  },
  {
    name: 'Look closely',
    body: 'Pictures and films. If a team gets it wrong, the others can buzz for 5.',
    items: [
      {
        ...REST_CAN_BUZZ,
        type: 'image',
        text: 'Which monument is this, and which city is it in?',
        mediaData: PICTURES.taj,
        answer: 'The Taj Mahal, Agra',
      },
      {
        ...REST_CAN_BUZZ,
        type: 'image',
        text: 'This stone wheel belongs to a temple built like a chariot. Where is it?',
        mediaData: PICTURES.wheel,
        answer: 'Konark, Odisha',
        allowPartial: false,
      },
      {
        ...REST_CAN_BUZZ,
        type: 'image-only',
        text: 'Name this monument',
        mediaData: PICTURES.charminar,
        fullscreenMedia: true,
        answer: 'Charminar, Hyderabad',
      },
      {
        ...REST_CAN_BUZZ,
        type: 'video',
        text: 'How many spokes does the Ashoka Chakra have?',
        mediaData: video('chakra'),
        answer: '24',
        timer: 20,
        allowPartial: false,
        hideAfterTimer: true,
      },
      {
        ...REST_CAN_BUZZ,
        type: 'video-only',
        text: 'Which festival is this?',
        mediaData: video('lamps'),
        answer: 'Diwali',
        allowPartial: false,
      },
      game(
        'blur',
        { image: PICTURES.rickshaw, drop: 10 },
        { answer: 'An auto-rickshaw', text: 'What is this?' },
      ),
    ],
  },
  {
    name: 'One clue at a time',
    body: 'The first clue is worth the most. Buzz early if you dare.',
    items: [
      game(
        'connect',
        {
          clues: words(
            'Rani ki Vav, the stepwell at Patan',
            'The stone chariot at Hampi',
            'The Ellora Caves',
            'The Sanchi Stupa',
            'The Red Fort',
          ),
          drop: 10,
        },
        { answer: 'They are on the backs of Indian banknotes', pointsCorrect: 50 },
      ),
      game(
        'connect',
        {
          clues: [
            { text: '', image: PICTURES.elephant },
            { text: 'A chariot' },
            { text: '', image: PICTURES.horse },
            { text: 'Foot soldiers' },
          ],
          drop: 10,
        },
        {
          text: 'Which game, first played in India, connects these?',
          answer: 'Chess. They were the pieces of its ancestor, chaturanga',
        },
      ),
      game(
        'whoami',
        {
          clues: words(
            'On a sea voyage in 1921 I asked why the sea is blue',
            'My discovery is about what happens to light when it scatters',
            'National Science Day marks the day I made it',
            'I won the Nobel Prize in Physics in 1930',
          ),
          drop: 10,
        },
        { answer: 'C. V. Raman' },
      ),
      game(
        'whoami',
        {
          clues: words(
            'The Brahmaputra floods me almost every year',
            'I have been a World Heritage Site since 1985',
            'I am a national park in Assam',
            'More one-horned rhinos live here than anywhere else',
          ),
          drop: 10,
        },
        { text: 'Which place am I?', answer: 'Kaziranga' },
      ),
      game(
        'sound',
        { audio: SOUNDS.tanpura, drop: 10 },
        {
          text: 'Which instrument, played behind singers, makes this sound?',
          answer: 'The tanpura',
        },
      ),
      {
        type: 'html',
        text: 'Which street snack is this?',
        htmlContent: SNACK_HTML,
        answer: 'Pani puri',
        pointsCorrect: 30,
        allowPartial: false,
      },
      {
        type: 'html',
        text: 'Name the city of lakes',
        htmlContent: CITY_HTML,
        answer: 'Udaipur',
        pointsCorrect: 40,
        allowPartial: false,
      },
    ],
  },
  {
    name: 'Then and now',
    body: 'Wrong answers cost 5, and the question passes to the next team.',
    items: [
      game(
        'order',
        { items: words('Ashoka', 'Akbar', 'Shivaji', 'Rani Lakshmibai', 'Mahatma Gandhi') },
        { text: 'Who was born first? Earliest to latest', timer: 45, pointsCorrect: 20 },
      ),
      {
        ...NEXT_TEAM,
        text: 'Name the two great epics of ancient India',
        answer: 'The Ramayana and the Mahabharata',
      },
      {
        ...NEXT_TEAM,
        text: 'Who chaired the committee that drafted the Constitution?',
        answer: 'B. R. Ambedkar',
        allowPartial: false,
      },
      {
        ...NEXT_TEAM,
        text: 'Which empire had its capital at Hampi?',
        answer: 'The Vijayanagara Empire',
        allowPartial: false,
      },
      {
        ...NEXT_TEAM,
        text: 'Which mission landed near the south pole of the Moon in August 2023?',
        answer: 'Chandrayaan-3',
        allowPartial: false,
      },
      {
        ...NEXT_TEAM,
        text: 'Who was the first Indian in space?',
        answer: 'Rakesh Sharma',
        showAnswer: 'on-timer-end',
        allowPartial: false,
      },
      {
        ...NEXT_TEAM,
        text: 'Who captained India to the 1983 Cricket World Cup?',
        answer: 'Kapil Dev',
        allowPartial: false,
      },
      game(
        'order',
        { items: words('Srinagar', 'Amritsar', 'Delhi', 'Bhopal', 'Hyderabad', 'Chennai') },
        { text: 'Put these cities in order, north to south', timer: 45, pointsCorrect: 20 },
      ),
    ],
  },
  {
    name: 'Pick a square',
    body: 'Choose a topic and a number. The bigger the number, the harder it gets.',
    items: [
      game('grid', {
        columns: [
          [
            'Food',
            `Which spice makes a curry yellow? = Turmeric
Which two things are ground for dosa batter? = Rice and urad dal
Which spice grows in the fields of Pampore, Kashmir? = Saffron`,
          ],
          [
            'Cinema',
            `What is the Hindi film industry called? = Bollywood
Which film has the song Naatu Naatu? = RRR
Who directed Pather Panchali? = Satyajit Ray`,
          ],
          [
            'Nature',
            `Which desert covers western Rajasthan? = The Thar
Where do Asiatic lions live in the wild? = Gir, Gujarat
Which mangrove forest does India share with Bangladesh? = The Sundarbans`,
          ],
          [
            'Sport',
            `Which sport did Sachin Tendulkar play? = Cricket
In which event did Neeraj Chopra win Olympic gold? = Javelin throw
Who became India's first chess grandmaster? = Viswanathan Anand`,
          ],
        ].map(([name, text]) => ({ name, cells: pairs(text) })),
      }),
    ],
  },
  {
    name: 'Rapid fire',
    body: 'One team at a time, 60 seconds each. Say pass if you are stuck.',
    items: [
      `Capital of India? = New Delhi
National fruit? = Mango
Which river flows past the Taj Mahal? = Yamuna
Which state is Kathakali from? = Kerala
Festival of colours? = Holi
Which city has the Gateway of India? = Mumbai
Which instrument did Ravi Shankar play? = Sitar
What is the currency called? = Rupee`,
      `National tree? = Banyan
Capital of Kerala? = Thiruvananthapuram
Which city has the Golden Temple? = Amritsar
Which city is called the Garden City? = Bengaluru
Spring harvest festival of Punjab? = Baisakhi
Who was called the Missile Man? = A. P. J. Abdul Kalam
Which ocean lies to the south? = Indian Ocean
Which bread is baked in a tandoor? = Naan`,
      `Capital of Tamil Nadu? = Chennai
Which city is called the Blue City? = Jodhpur
Yoga word for a pose? = Asana
Who wrote The God of Small Things? = Arundhati Roy
Which dance is Gujarat known for at Navratri? = Garba
Who founded the Maurya Empire? = Chandragupta Maurya
Boats on Dal Lake? = Shikaras
White Bengali sweet in syrup? = Rasgulla`,
      `Capital of West Bengal? = Kolkata
Which river does the Howrah Bridge cross? = Hooghly
Which hill town has a famous toy train? = Darjeeling
Who was called the Iron Man of India? = Sardar Patel
Which state is Bihu from? = Assam
Which festival lasts nine nights? = Navratri
Which state has the Ajanta Caves? = Maharashtra
National animal? = Tiger`,
    ].map((text, i) => game('rapid', { items: pairs(text) }, { text: `Rapid fire ${i + 1}` })),
  },
];

const TEAMS = [
  {
    name: 'Night Owls',
    photo: PICTURES.owl,
    about:
      'Three friends who started quizzing in a hostel corridor at two in the morning.\n\nStrong on history. Weak before breakfast.',
  },
  {
    name: 'Monsoon Crew',
    members: ['woman', 'woman'],
    photo: PICTURES.umbrella,
    about:
      'They have never missed a quiz because of rain.\nThey have arrived soaked at eleven of them.',
  },
  {
    name: 'Chai Break',
    members: ['man', 'woman'],
    photo: PICTURES.tea,
    about: 'Four colleagues, one flask.\n\nThey promise to discuss every answer, and never do.',
  },
  // Left without an About text, so the demo shows both kinds of intro.
  { name: 'Kabir', kind: 'solo', members: ['man', 'woman'], photo: PICTURES.player },
];

export const INDIA_THEME = mergeTheme({
  ...DEFAULT_THEME,
  name: 'Peacock',
  colors: {
    ...DEFAULT_THEME.colors,
    bgVoid: '#06222C',
    ...shadesOf('#06222C'),
    textPrimary: '#FFF8EC',
    textMuted: '#A9C9CC',
    accentPrimary: '#FFB52E',
    accentSecondary: '#F2467D',
    accentWarn: '#FF9A4D',
    accentSuccess: '#5FE0A0',
  },
  radius: '20px',
  backgroundImage: PICTURES.background,
  buzzerSoundDataUrl: SOUNDS.bell,
  effects: { background: 'curtain', entrance: 'rise', buzzer: 'dome', motion: 'full', glow: 60 },
});

export function createIndiaQuiz() {
  const questions = [
    createSlide('info', {
      text: 'Welcome to The Great India Quiz',
      body: 'Six rounds, four teams.\nBuzz when you know it. The first buzz answers.',
    }),
  ];
  ROUNDS.forEach(({ name, body, items }, i) => {
    const place = { round: i + 1, roundName: name };
    if (name === 'Then and now') {
      questions.push(
        createSlide('image-slide', {
          round: i,
          roundName: ROUNDS[i - 1].name,
          mediaData: PICTURES.mountains,
          imageFit: 'cover',
        }),
      );
    }
    questions.push(createSlide('round-header', { text: name, body, ...place }));
    questions.push(...items.map((item) => createQuestion({ ...item, ...place })));
  });
  questions.push(
    createQuestion({
      text: 'How tall is the Statue of Unity, in metres? The closest answer wins',
      answer: '182 metres',
      tiebreaker: true,
      round: ROUNDS.length,
      timer: 20,
      ...NO_PENALTY,
    }),
  );
  questions.forEach((question, i) => {
    question.id = `india-${i + 1}`;
  });

  return {
    ...createEmptyQuiz(),
    name: 'The Great India Quiz',
    description: 'Food, films, forests and a few surprises.',
    logoDataUrl: PICTURES.logo,
    teams: TEAMS.map(({ name, ...rest }, i) => ({ ...createTeam(name, `${1001 + i}`), ...rest })),
    questions,
  };
}
