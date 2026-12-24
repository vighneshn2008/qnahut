import { uid, generateTeamCode } from './id.js';

/** Real question types — things a team answers and can be scored on. */
export const QUESTION_TYPES = ['text', 'image', 'video', 'image-only', 'video-only', 'html'];

/** Non-question "slide" types — shown to the room but never scored or timed. */
export const SLIDE_TYPES = ['round-header', 'info', 'image-slide'];

/** Every type that can appear in the running order (questions + slides). */
export const ITEM_TYPES = [...QUESTION_TYPES, ...SLIDE_TYPES];

export function uniqueTeamCode(teams = []) {
  const used = new Set(teams.map((team) => team.code));
  let code = generateTeamCode();
  while (used.has(code)) code = generateTeamCode();
  return code;
}

export function createTeam(name, code = generateTeamCode(), email = '') {
  return {
    id: uid('team'),
    name,
    code,
    email,
    kind: 'team', // 'solo' for one person playing alone
    members: ['woman', 'man'], // who sits at the table; someone alone is the first
    about: '', // a paragraph for the team intro, line breaks included
    photo: null, // small square data URL, shown on the table
    score: 0,
    connected: false,
  };
}

/** What a player can be shown as, and what the choice is called. */
export const PLAYER_KINDS = [
  ['woman', 'Woman'],
  ['man', 'Man'],
  ['unspecified', 'Unspecified'],
];

/** Who sits at this team's table: a key of PLAYER_KINDS for each player. */
export function membersOf(team) {
  const players = [0, 1].map((i) =>
    PLAYER_KINDS.some(([kind]) => kind === team.members?.[i])
      ? team.members[i]
      : PLAYER_KINDS[i][0],
  );
  return team.kind === 'solo' ? players.slice(0, 1) : players;
}

export function hasDuplicateTeamIdentifiers(teams = []) {
  const codes = new Set();
  const emails = new Set();

  return teams.some((team) => {
    const code = String(team.code || '').trim();
    const email = String(team.email || '')
      .trim()
      .toLowerCase();
    if (code && codes.has(code)) return true;
    if (email && emails.has(email)) return true;
    if (code) codes.add(code);
    if (email) emails.add(email);
    return false;
  });
}

/**
 * A single item in the running order. `isSlide: true` marks a non-question
 * slide (round header / info) — those ignore timer, marks and answer.
 */
export function createQuestion(overrides = {}) {
  const isSlide = SLIDE_TYPES.includes(overrides.type);
  return {
    id: uid('q'),
    type: 'text',
    isSlide,
    text: '',
    body: '', // long-form text for info/round-header slides
    htmlContent: '', // raw markup for the 'html' question type
    preset: '', // key of a ready-made HTML question, see src/live/presets.js
    data: null, // what the host filled in for that preset
    mediaLabel: '',
    mediaData: null, // base64 data URL for an uploaded image/video, if any
    imageFit: 'contain',
    fullscreenMedia: false,
    round: 1,
    roundName: '',
    tiebreaker: false,
    answer: '',
    showAnswer: 'after-scoring',
    hideAfterTimer: false,
    timer: 30,
    // Per-question scoring — there is no quiz-wide scoring config anymore.
    pointsCorrect: 10,
    pointsWrong: -5,
    allowPartial: true,
    pointsPartial: 5,
    ...overrides,
  };
}

/** Convenience factory for a round-header / info slide. */
export function createSlide(slideType = 'round-header', overrides = {}) {
  return createQuestion({
    type: slideType,
    text: slideType === 'round-header' ? 'Round' : slideType === 'image-slide' ? '' : 'Info',
    fullscreenMedia: slideType === 'image-slide',
    ...overrides,
  });
}

const DEFAULT_TEAMS = 6;

/** A brand-new, empty quiz — the starting point for the setup wizard. */
export function createEmptyQuiz() {
  const teams = [];
  while (teams.length < DEFAULT_TEAMS) {
    teams.push(createTeam(`Team ${teams.length + 1}`, uniqueTeamCode(teams)));
  }
  return {
    id: uid('quiz'),
    name: '',
    description: '',
    hostPassword: '',
    logoDataUrl: null,
    teams,
    // Buzzer/leaderboard/timer defaults — edited from the host dashboard's
    // quiz settings panel, not the setup wizard.
    modes: {
      leaderboard: true,
      buzzer: true,
      requireTextAnswer: false,
      allowMultipleBuzzes: false,
      defaultTimer: 30,
      projectorTimer: true,
      projectorBuzzer: true,
      projectorLeaderboard: true,
      projectorTeams: true, // the teams at their tables, below a question
      hideQuestionAfterBuzz: false,
      passOn: '', // after a wrong answer: 'open' to every other team, or 'next' in line
      pounce: false, // teams may first type a secret answer, for more or fewer points
      pounceRight: null, // null: twice the question's own points
      pounceWrong: null,
      passPoints: null, // what it is worth then; null keeps the question's own points
    },
    questions: [],
    currentQuestionIndex: 0,
    timer: { remaining: 30, running: false },
    buzzer: { locked: false, order: [], answers: {} },
    scoreEvents: [],
    projectorView: 'question',
    projectorQuestionRevealed: false,
  };
}

/** Why these teams can't be used yet, or an empty string when they can. */
export function teamsProblem(teams = []) {
  if (teams.some((team) => !String(team.name || '').trim())) return 'Every team needs a name.';
  if (teams.some((team) => !String(team.code || '').trim())) return 'Every team needs a code.';
  if (hasDuplicateTeamIdentifiers(teams)) return 'Team codes and email addresses must be unique.';
  return '';
}
