/** The intro's timeline, shared by the 3D studio and the page around it. */

/**
 * The taped-together mess before the show (mess.js), in seconds: the light comes on, three
 * things land on the table, tape runs over them and then, with the words on it, over the
 * whole picture. The whole line stays for three seconds. Then it creaks from `strain` on, and
 * snaps. Counted from there, the light begins to `fade`, until it is `dark`.
 */
export const MESS = {
  light: 0.1,
  board: 0.5,
  laptop: 0.84,
  buzzer: 1.16,
  tape: 1.5,
  words: 2.85,
  wordsFor: 0.8,
  strain: 6,
  snap: 6.7,
  fade: 0.62,
  dark: 1.25,
};

/** What the tape says, broken for wide windows and for all others. */
export const TAPED_WORDS = [
  ['Hosting a quiz shouldn’t mean duct-taping', 'a PPT, a whiteboard and a buzzer together'],
  ['Hosting a quiz shouldn’t mean', 'duct-taping a PPT, a whiteboard', 'and a buzzer together'],
];
/** What the tape is written with when the marker's letters can't be had, as without internet. */
export const SPARE_PEN = {
  weight: 700,
  family: "'Marker Felt', 'Segoe Print', 'Unbounded Variable', sans-serif",
};
/** Fetches the marker's letters, and answers what to write with. */
export async function loadMarker() {
  const pen = { weight: 400, family: "'Permanent Marker'" };
  const fetchIt = () =>
    document.fonts.load(`64px ${pen.family}`, TAPED_WORDS[0].join('')).catch(() => []);
  let found = await fetchIt();
  if (!found.length && document.readyState !== 'complete') {
    // The list of fonts may itself still be on its way.
    await new Promise((resolve) => {
      window.addEventListener('load', resolve, { once: true });
    });
    found = await fetchIt();
  }
  return found.length ? pen : SPARE_PEN;
}

/**
 * What happens on the empty stage before the first round, in seconds: a quiz is
 * typed, it turns into a finished slide, a theme is chosen and the teams arrive.
 */
export const PRELUDE = {
  type: 1.5,
  answer: 3.9,
  design: 5.2,
  theme: 7.4,
  themeEvery: 0.95,
  join: 11.6,
  joinEvery: 0.6,
  end: 16,
};

/**
 * How the show opens, in seconds: three lamps go on one by one, the letters of the name
 * light up, and then the whole stage goes off at once.
 */
export const OPENING = { lamps: [0.2, 0.6, 1.0], letters: 1.45, every: 0.11, bang: 2.35 };
/** The same in short, for the app's home page, which somebody opens every day. */
export const LIGHTS_ON = { lamps: [0.15, 0.32, 0.49], letters: 0.62, every: 0.05, bang: 1.12 };
/** In the app's intro the name stays on the stage for so long, before the story begins. */
export const TITLE_FOR = 5.2;

const clamp01 = (value) => Math.min(1, Math.max(0, value));

// The intro is one camera move over an empty stage that fills up (PRELUDE), then
// the first round. The round's clock starts at ROUND_START, so the buzz comes as
// the camera reaches the winning table and the answer at PAYOFF_AT.
export const INTRO_SECONDS = 25.8;
export const ROUND_START = -1.7;
export const PAYOFF_AT = 23.3;
// What the caption says, and from when. The page draws it over the scene.
export const CAPTIONS = [
  { at: 0, text: '' },
  { at: 0.9, text: 'Just type your questions' },
  { at: PRELUDE.design, text: 'No graphic design needed' },
  { at: PRELUDE.theme, text: 'Choose a theme' },
  { at: PRELUDE.join, text: 'Teams join with their phones' },
  { at: PRELUDE.end, text: 'And the quiz begins' },
  { at: 19.2, text: '' },
];
export const captionAt = (list, time) => list.findLast(({ at }) => time >= at)?.text || '';

/** What has been typed of the first question by this moment of the prelude. */
export function typedAt(time, { lines, answer }) {
  const typed = (text, from, perSecond) =>
    text.slice(0, Math.max(0, Math.floor((time - from) * perSecond)));
  return {
    question: typed(lines.join(' '), PRELUDE.type, 17),
    answer: typed(answer, PRELUDE.answer, 7),
  };
}

/** Which preset the studio is trying on at this moment, or null for the visitor's own. */
export function trialAt(time, own) {
  const tries = [3, 4, 5].map((index) => (index === own ? 1 : index));
  return tries[Math.floor((time - PRELUDE.theme - 0.8) / PRELUDE.themeEvery)] ?? null;
}

/**
 * The same story told by scrolling, one entry per section of the page. The story runs
 * `from` one time `to` another while the section's copy is pinned, for so many `screens`,
 * and the studio's camera has a stop for each (STORY_STOPS in studioScene.js).
 */
export const SCROLL_STEPS = [
  { name: 'opening', from: -0.4, to: -0.4 },
  { name: 'type', from: 0.9, to: 7, screens: 2.3 },
  { name: 'types', from: 7.1, to: 7.3, screens: 2.3 },
  { name: 'theme', from: 7.6, to: 11.5, screens: 2.3 },
  { name: 'join', from: 11.9, to: 15.9, screens: 2 },
  { name: 'master', from: 16.3, to: 18.9, screens: 1.6 },
  { name: 'buzz', from: 20.9, to: 22.8, screens: 1.6 },
  { name: 'scores', from: 23.3, to: INTRO_SECONDS, screens: 1.7 },
];
const TYPES_STEP = SCROLL_STEPS.findIndex(({ name }) => name === 'types');

/**
 * Where the page is among its sections. `position` is a whole number while a section is
 * pinned and moves to the next in between; `through` is how far the pinned one has come.
 */
export function placeIn(boxes, height) {
  for (let i = 0; i < boxes.length; i += 1) {
    const start = boxes[i].top;
    const end = boxes[i].bottom - height;
    if (start > 0) {
      const from = i ? boxes[i - 1].bottom - height : 0;
      return { position: i ? i - start / (start - from || 1) : 0, through: 0 };
    }
    if (end >= 0) return { position: i, through: clamp01(-start / (end - start || 1)) };
  }
  return { position: boxes.length - 1, through: 1 };
}

export function timeAt({ position, through }) {
  const index = Math.floor(position);
  const { from, to } = SCROLL_STEPS[index];
  if (position === index) return from + (to - from) * through;
  return to + (SCROLL_STEPS[index + 1].from - to) * (position - index);
}

/** Which kind of question the board shows, or null outside that section. */
export function slideAt({ position, through }, count) {
  if (Math.abs(position - TYPES_STEP) > 0.5) return null;
  if (position !== TYPES_STEP) return position < TYPES_STEP ? 0 : count - 1;
  return Math.min(count - 1, Math.floor(through * count));
}
