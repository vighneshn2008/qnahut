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
import { PHOTOGRAPHERS, PICTURES } from './pictures.mjs';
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

// How teams answer, and what the big screen shows. All of it can be set beside a question.
/** The tables make room, and the question fills the whole screen. */
const FULL_SCREEN = { projectorTeams: false };
/** A wrong answer isn't the end of the question. */
const REST_CAN_BUZZ = { passOn: 'open', passPoints: 5 };
/** No buzzers: one team after another. */
const TAKE_TURNS = { buzzer: false, passOn: 'next', passPoints: 5 };
/** Sure teams type a secret answer first. After that it goes round the others. */
const POUNCE = { pounce: true, pounceRight: 20, pounceWrong: -10, buzzer: false, passOn: 'next' };
const EVERYONE_TYPES = { requireTextAnswer: true, allowMultipleBuzzes: true };

const SNACK_HTML = `<style>
  h2 { font-size: 2.8rem }
  p { font-size: 2.1rem }
  h1 { font-size: 5rem }
</style>

<h2>Which street snack is this?</h2>

<p data-step="1" data-points="30">You eat it whole, or it ends up on your shirt</p>
<p data-step="2" data-points="20">Kolkata calls it phuchka</p>
<p data-step="3" data-points="10">Delhi calls it gol gappa</p>

<h1 data-answer>Pani puri</h1>`;

const CITY_HTML = `<style>
  h2 { font-size: 2.8rem }
  h1 { font-size: 5rem }
</style>

<h2>Name the city of lakes</h2>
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
    ].map(([text, answer]) => ({ text, answer, ...NO_PENALTY })),
  },
  {
    name: 'Look closely',
    body: 'Pictures and films on the whole screen.\nIf a team gets it wrong, the others can buzz for 5.',
    rules: { ...FULL_SCREEN, ...REST_CAN_BUZZ },
    items: [
      {
        type: 'image',
        text: 'Which monument is this, and which city is it in?',
        mediaData: PICTURES.taj,
        answer: 'The Taj Mahal, Agra',
      },
      {
        modes: { hideQuestionAfterBuzz: true },
        type: 'image',
        text: 'This stone wheel belongs to a temple built like a chariot. Where is it?',
        mediaData: PICTURES.wheel,
        answer: 'Konark, Odisha',
        allowPartial: false,
      },
      {
        type: 'image-only',
        text: 'Name this monument',
        mediaData: PICTURES.charminar,
        fullscreenMedia: true,
        answer: 'Charminar, Hyderabad',
      },
      {
        type: 'video',
        text: 'How many spokes does the Ashoka Chakra have?',
        mediaData: video('chakra'),
        answer: '24',
        allowPartial: false,
        hideAfterTimer: true,
      },
      {
        modes: { projectorTimer: false },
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
        {
          answer: 'They are on the backs of Indian banknotes',
          pointsCorrect: 50,
          modes: FULL_SCREEN,
        },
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
          modes: FULL_SCREEN,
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
        modes: FULL_SCREEN,
        pointsCorrect: 30,
        allowPartial: false,
      },
      {
        type: 'html',
        text: 'Name the city of lakes',
        htmlContent: CITY_HTML,
        answer: 'Udaipur',
        modes: FULL_SCREEN,
        pointsCorrect: 40,
        allowPartial: false,
      },
    ],
  },
  {
    name: 'Bit by bit',
    body: 'Pictures that hide something. The sooner you know, the more it is worth.',
    rules: FULL_SCREEN,
    items: [
      game(
        'zoom',
        { image: PICTURES.tiger, spot: { x: 56, y: 32 }, drop: 10 },
        { text: 'Which animal is this?', answer: 'A tiger' },
      ),
      game(
        'tiles',
        { image: PICTURES.owl, drop: 5 },
        { text: 'Who is hiding behind the tiles?', answer: 'An owl' },
      ),
      game(
        'shadow',
        { emoji: '🐪', image: null },
        { text: 'Who crosses the Thar with this shadow?', answer: 'A camel' },
      ),
      game(
        'memory',
        { items: words('🌶️', '🧄', '🧅', '🍋', '🥥', '🥭', '🍌', '🍅') },
        { text: 'What was between the garlic and the lemon?', answer: 'The onion' },
      ),
      game(
        'film',
        { film: video('race'), stopAt: 2.6 },
        { text: 'Who reaches the chai stall first?', answer: 'The elephant' },
      ),
    ],
  },
  {
    name: 'Then and now',
    body: 'No buzzers. The teams take turns, and what one can’t answer goes to the next for 5.',
    rules: TAKE_TURNS,
    items: [
      game(
        'order',
        { items: words('Ashoka', 'Akbar', 'Shivaji', 'Rani Lakshmibai', 'Mahatma Gandhi') },
        {
          text: 'Who was born first? Earliest to latest',
          pointsCorrect: 20,
          pointsWrong: 0,
          modes: FULL_SCREEN,
        },
      ),
      {
        text: 'Name the two great epics of ancient India',
        answer: 'The Ramayana and the Mahabharata',
        pointsWrong: 0,
      },
      {
        text: 'Who chaired the committee that drafted the Constitution?',
        answer: 'B. R. Ambedkar',
        ...NO_PENALTY,
      },
      {
        text: 'Who was the first Indian in space?',
        answer: 'Rakesh Sharma',
        showAnswer: 'on-timer-end',
        ...NO_PENALTY,
      },
      {
        text: 'Who captained India to the 1983 Cricket World Cup?',
        answer: 'Kapil Dev',
        ...NO_PENALTY,
      },
      game(
        'order',
        { items: words('Srinagar', 'Amritsar', 'Delhi', 'Bhopal', 'Hyderabad', 'Chennai') },
        {
          text: 'Put these cities in order, north to south',
          pointsCorrect: 20,
          pointsWrong: 0,
          modes: FULL_SCREEN,
        },
      ),
    ],
  },
  {
    name: 'Word games',
    body: 'Letters, clues and pairs. Buzz when you see it.',
    items: [
      game(
        'choice',
        { items: words('Bharatanatyam', 'Kathak', 'Odissi', 'Kathakali') },
        { text: 'Which classical dance comes from Tamil Nadu?' },
      ),
      game(
        'crossword',
        {
          words: [
            ['A crisp triangle filled with potato', 'Samosa'],
            ['A thin, crisp pancake of rice and lentils', 'Dosa'],
            ['A soft, steamed rice cake', 'Idli'],
            ['A cooling side dish made with yoghurt', 'Raita'],
            ['A flat bread from the tandoor', 'Naan'],
            ['A simple dish of lentils', 'Dal'],
          ].map(([q, a]) => ({ q, a })),
        },
        { text: 'A crossword you can eat', modes: FULL_SCREEN },
      ),
      game(
        'scramble',
        { word: 'Kerala', drop: 10 },
        { text: 'Unscramble this state', modes: FULL_SCREEN },
      ),
      game(
        'match',
        {
          items: pairs(`Onam = Kerala
Pongal = Tamil Nadu
Durga Puja = West Bengal
Hornbill Festival = Nagaland`),
        },
        { text: 'Which state is each festival known from?', modes: FULL_SCREEN },
      ),
    ],
  },
  {
    name: 'Pounce',
    body: 'Sure of it? Type your answer on your phone. Right is +20, wrong is -10.\nThen the teams that waited get their chance.',
    rules: POUNCE,
    items: [
      {
        type: 'image',
        text: 'This stone chariot stands at Hampi. Which empire had its capital there?',
        mediaData: PICTURES.chariot,
        answer: 'The Vijayanagara Empire',
        allowPartial: false,
      },
      {
        text: 'Which mission landed near the south pole of the Moon in August 2023?',
        answer: 'Chandrayaan-3',
        allowPartial: false,
      },
      {
        // After this pounce the others can buzz, instead of taking turns.
        modes: { buzzer: true, passOn: 'open' },
        text: 'Which 1913 film was the first full-length feature made in India?',
        answer: 'Raja Harishchandra',
        allowPartial: false,
      },
    ],
  },
  {
    name: 'Everyone writes',
    body: 'No race this time. Every team types an answer, and every right one counts.',
    rules: EVERYONE_TYPES,
    items: [
      {
        type: 'image',
        text: 'Name this palace, built with hundreds of small windows',
        mediaData: PICTURES.hawaMahal,
        answer: 'Hawa Mahal',
        ...NO_PENALTY,
      },
      { text: 'Which spice is called the queen of spices?', answer: 'Cardamom', ...NO_PENALTY },
      { text: 'How many states does India have?', answer: '28', ...NO_PENALTY },
    ],
  },
  {
    name: 'Pick a square',
    body: 'Choose a topic and a number. The bigger the number, the harder it gets.',
    rules: FULL_SCREEN,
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
    name: 'Party games',
    body: 'A wheel, a few boxes and some wild guesses.',
    items: [
      game('wheel', { items: [] }, { text: 'Who picks the first box?', modes: FULL_SCREEN }),
      game('boxes', {
        items: words('10', '-10', 'Sing a film song!', '20', '-5', '30', 'Swap seats', '15'),
      }),
      game(
        'top',
        {
          items: pairs(`Chai = 40
Samosas = 25
A bottle of water = 15
A magazine = 10
Bananas = 5`),
        },
        { text: 'Name something people buy at a railway station', modes: FULL_SCREEN },
      ),
      game(
        'closest',
        { number: 72.5, unit: 'metres' },
        { text: 'How tall is the Qutub Minar, in metres?' },
      ),
    ],
  },
  {
    name: 'Rapid fire',
    body: 'One team at a time, 30 seconds each. Say pass if you are stuck.',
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
    ].map((text, i) =>
      game('rapid', { items: pairs(text) }, { text: `Rapid fire ${i + 1}`, timer: 30 }),
    ),
  },
];

const TEAMS = [
  {
    name: 'Night Owls',
    photo: PICTURES.owl,
    about:
      'Two friends who started quizzing in a hostel corridor at two in the morning.\n\nStrong on history. Weak before breakfast.',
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
    about: 'Two colleagues, one flask.\n\nThey promise to discuss every answer, and never do.',
  },
];

/**
 * Mysore Palace with its lights on: gold against a deep plum night, on a checkerboard of
 * marble. Without the picture, the stars come out behind the stage.
 */
export const INDIA_THEME = mergeTheme({
  ...DEFAULT_THEME,
  name: 'Palace Night',
  colors: {
    ...DEFAULT_THEME.colors,
    bgVoid: '#1A0B2B',
    ...shadesOf('#1A0B2B'),
    textPrimary: '#FFF7E8',
    textMuted: '#CDB8DC',
    accentPrimary: '#FFC145',
    accentSecondary: '#2069E0',
    accentWarn: '#FF9A4D',
    accentSuccess: '#4FDDA0',
  },
  radius: '22px',
  backgroundImage: PICTURES.background,
  effects: {
    background: 'stars',
    floor: 'checker',
    lights: 'gold',
    frame: 'double',
    paper: 'gold',
    surface: 'lit',
    entrance: 'unfold',
    buzzer: 'dome',
    motion: 'full',
    glow: 80,
  },
});

export function createIndiaQuiz() {
  const questions = [
    createSlide('info', {
      text: 'Welcome to The Great India Quiz',
      body: 'Eleven rounds, three teams.\nBuzz when you know it. The first buzz answers.',
    }),
  ];
  ROUNDS.forEach(({ name, body, rules, items }, i) => {
    const place = { round: i + 1, roundName: name };
    const withRules = ({ modes, ...item }) => ({
      ...item,
      ...place,
      ...((rules || modes) && { modes: { ...rules, ...modes } }),
    });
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
    questions.push(...items.map((item) => createQuestion(withRules(item))));
  });
  questions.push(
    createQuestion({
      text: 'How tall is the Statue of Unity, in metres? The closest answer wins',
      answer: '182 metres',
      tiebreaker: true,
      showAnswer: 'manual',
      modes: EVERYONE_TYPES,
      round: ROUNDS.length,
      ...NO_PENALTY,
    }),
  );
  questions.push(
    createSlide('info', {
      text: 'Thank you for playing',
      body: `Photos by ${PHOTOGRAPHERS.join(', ')}.\nShared under Creative Commons Attribution licences. Some were cropped or recoloured.`,
      round: ROUNDS.length,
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
