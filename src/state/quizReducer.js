import { isPouncing } from '../../server/buzzer.js';
import { uid } from '../utils/id.js';
import { applySetup, emptyLive, liveOf, mergeLiveState } from './live.js';
import { passFrom } from './passing.js';
import { insertItem, moveItem } from './runningOrder.js';
import { swapTexts } from '../utils/swapTexts.js';
import { hasDuplicateTeamIdentifiers } from '../utils/quizFactory.js';

export const initialQuizState = null;

const emptyBuzzer = () => ({ locked: false, order: [], answers: {} });

/** Seconds left on a timer, derived from its deadline while it is running. */
export function timerSecondsLeft(timer, now) {
  if (timer?.running && timer.endsAt) {
    return Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
  }
  return Math.max(0, timer?.remaining ?? 0);
}

export function questionDuration(quiz, index = quiz.currentQuestionIndex) {
  const seconds = quiz.questions[index]?.timer;
  return seconds > 0 ? seconds : quiz.modes.defaultTimer || 30;
}

/** A question's countdown starts as soon as it is shown; slides have none. */
function timerForItem(quiz, index, now) {
  const item = quiz.questions[index];
  const remaining = questionDuration(quiz, index);
  if (!item || item.isSlide) return { remaining, running: false, endsAt: null };
  return { remaining, running: true, endsAt: now + remaining * 1000 };
}

/** Puts a different item on screen, with a fresh timer and buzzer. */
function showItem(state, index, now) {
  const revealed = state.projectorView === 'answer' || state.projectorView === 'answers';
  const leaving = liveOf(state);
  const leavingId = state.questions[state.currentQuestionIndex]?.id;
  const savedLive = leaving.keep ? { ...state.savedLive, [leavingId]: leaving } : state.savedLive;
  const live = { ...emptyLive(), ...savedLive?.[state.questions[index]?.id], run: leaving.run + 1 };
  const timer = timerForItem(state, index, now);
  return {
    ...state,
    currentQuestionIndex: index,
    live,
    ...(savedLive && { savedLive }),
    buzzerEpoch: (state.buzzerEpoch || 0) + 1,
    timer: live.holdClock ? { ...timer, running: false, endsAt: null } : timer,
    buzzer: emptyBuzzer(),
    passed: null,
    pounce: null,
    // Never carry the previous answer over to the next question.
    projectorView: revealed ? 'question' : state.projectorView,
    projectorQuestionRevealed: false,
  };
}

/**
 * Passes the question on after this team's try, or returns the state unchanged.
 * Whoever is next gets the full time.
 */
function passOn(state, teamId, now) {
  const pass = passFrom(state, teamId, now);
  if (!pass) return state;
  let { timer } = state;
  if (pass.isOver) {
    timer = { remaining: timerSecondsLeft(timer, now), running: false, endsAt: null };
  } else if (!liveOf(state).holdClock) {
    timer = timerForItem(state, state.currentQuestionIndex, now);
  }
  return {
    ...state,
    passed: pass.passed,
    buzzer: { ...emptyBuzzer(), order: pass.order },
    buzzerEpoch: (state.buzzerEpoch || 0) + 1,
    timer,
    // The next team has to be able to read it.
    projectorQuestionRevealed: true,
  };
}

/** Adds a score, or a pass worth nothing, that Undo can take back whole. */
function withEvent(before, after, { teamId, delta, label }, id = uid('evt')) {
  const event = {
    id,
    teamId,
    delta,
    label,
    questionId: before.questions[before.currentQuestionIndex]?.id,
  };
  if (after !== before) {
    const { passed = null, buzzer } = before;
    event.undo = { epoch: after.buzzerEpoch, passed, order: buzzer.order };
  }
  return {
    ...after,
    teams: after.teams.map((t) =>
      t.id === teamId ? { ...t, score: roundScore(t.score + delta) } : t,
    ),
    scoreEvents: [...after.scoreEvents, event],
  };
}

/**
 * Walks from `fromIndex` in `direction` (+1/-1), skipping any question
 * flagged as a tiebreaker. Tiebreakers are excluded from the normal
 * sequential flow — they're only reachable by clicking them directly in
 * the question nav strip (see GOTO_QUESTION, which never skips).
 */
export function nextSequentialIndex(quiz, fromIndex, direction) {
  let index = fromIndex + direction;
  while (quiz.questions[index]?.tiebreaker) index += direction;
  return quiz.questions[index] ? index : fromIndex;
}

/** Keeps the same item on screen after the running order changes. */
function withQuestions(state, questions, now) {
  const currentId = state.questions[state.currentQuestionIndex]?.id;
  const index = questions.findIndex((q) => q.id === currentId);
  if (index >= 0) return { ...state, questions, currentQuestionIndex: index };
  const fallback = Math.max(0, Math.min(state.currentQuestionIndex, questions.length - 1));
  const next = showItem({ ...state, questions }, fallback, now);
  return { ...next, timer: { ...next.timer, running: false, endsAt: null } };
}

/** What an HTML question's page is built from. */
const FRAME_FIELDS = [
  'htmlContent',
  'inputs',
  'preset',
  'data',
  'text',
  'answer',
  'pointsCorrect',
  'pointsWrong',
];

/** Puts links in place of uploads, and a hash in place of a password. */
export function applyPrepared(quiz, { swaps, hashed, passwordHash }) {
  const next = swapTexts(quiz, new Map(swaps));
  // Someone may have typed another password meanwhile; that one is still to do.
  if (!passwordHash || next.hostPassword !== hashed) return next;
  return { ...next, hostPassword: '', passwordHash };
}

const roundScore = (value) => Math.round(value * 100) / 100;

export function quizReducer(state = initialQuizState, action) {
  if (action.type === 'LOAD_QUIZ') {
    const incoming = action.payload;
    const connected = new Set(
      (state?.teams || []).filter((team) => team.connected).map((team) => team.id),
    );
    // The buzzer arrives separately; keep it unless the question moved on.
    const sameRound = state?.id === incoming.id && state.buzzerEpoch === incoming.buzzerEpoch;
    return {
      ...incoming,
      teams: (incoming.teams || []).map((team) => ({
        ...team,
        connected: connected.has(team.id),
      })),
      buzzer: (sameRound ? state.buzzer : incoming.buzzer) || emptyBuzzer(),
    };
  }
  if (action.type === 'RESET') return null;
  if (!state) return state;

  switch (action.type) {
    case 'SYNCED':
      if (action.payload.quizId !== state.id) return state;
      return {
        ...state,
        syncRevision: action.payload.revision,
        // Higher than ours after opening a quiz the server still remembered.
        buzzerEpoch: Math.max(state.buzzerEpoch || 0, action.payload.buzzerEpoch || 0),
      };

    // Uploads became links and the password a hash; see prepareQuiz.
    case 'QUIZ_PREPARED':
      return applyPrepared(state, action.payload);

    case 'SERVER_BUZZER': {
      const { epoch = 0, ...buzzer } = action.payload;
      return epoch === (state.buzzerEpoch || 0) ? { ...state, buzzer } : state;
    }

    // Clears locally at once; the server follows when it sees the new round.
    case 'BUZZER_RESET':
      return {
        ...state,
        buzzerEpoch: (state.buzzerEpoch || 0) + 1,
        buzzer: emptyBuzzer(),
        passed: null,
      };

    case 'UPDATE_TEAMS': {
      const teams = action.payload;
      if (hasDuplicateTeamIdentifiers(teams)) return state;
      const ids = new Set(teams.map((team) => team.id));
      return {
        ...state,
        teams,
        scoreEvents: state.scoreEvents.filter((event) => ids.has(event.teamId)),
        buzzer: {
          ...state.buzzer,
          order: state.buzzer.order.filter((entry) => ids.has(entry.teamId)),
          answers: Object.fromEntries(
            Object.entries(state.buzzer.answers).filter(([id]) => ids.has(id)),
          ),
        },
      };
    }

    case 'UPDATE_META':
      return { ...state, ...action.payload };

    case 'UPDATE_ALL_QUESTIONS':
      return {
        ...state,
        questions: state.questions.map((q) => (q.isSlide ? q : { ...q, ...action.payload })),
      };

    case 'UPDATE_THEME':
      return { ...state, theme: action.payload };

    case 'ADD_QUESTION': {
      const { item, index } = action.payload;
      const questions = insertItem(state.questions, item, index);
      // The first item of an empty quiz goes on screen; any other waits its turn.
      if (state.questions.length === 0) return { ...state, questions };
      return withQuestions(state, questions, action.now);
    }

    case 'UPDATE_QUESTION':
      return {
        ...state,
        questions: state.questions.map((q) => {
          if (q.id !== action.payload.id) return q;
          const { patch } = action.payload;
          const next = { ...q, ...patch };
          // A new edit number tells open frames to load the changed content.
          if (FRAME_FIELDS.some((field) => field in patch)) next.edit = (q.edit || 0) + 1;
          return next;
        }),
      };

    case 'DELETE_QUESTION':
      return withQuestions(
        state,
        state.questions.filter((q) => q.id !== action.payload),
        action.now,
      );

    case 'MOVE_QUESTION': {
      const questions = moveItem(state.questions, action.payload.id, action.payload.to);
      return questions === state.questions ? state : withQuestions(state, questions, action.now);
    }

    case 'GOTO_QUESTION': {
      const index = Math.max(0, Math.min(action.payload, state.questions.length - 1));
      return showItem(state, index, action.now);
    }

    case 'NEXT_QUESTION':
    case 'PREV_QUESTION': {
      const direction = action.type === 'NEXT_QUESTION' ? 1 : -1;
      const index = nextSequentialIndex(state, state.currentQuestionIndex, direction);
      return index === state.currentQuestionIndex ? state : showItem(state, index, action.now);
    }

    /* What an HTML question asks for. `run` drops messages from the previous one. */
    case 'LIVE_SETUP': {
      const live = liveOf(state);
      if (action.payload.run !== live.run) return state;
      const next = applySetup(live, action.payload.options);
      if (JSON.stringify(next) === JSON.stringify(live)) return state;
      if (live.ready || !next.holdClock) return { ...state, live: next };
      const timer = { remaining: questionDuration(state), running: false, endsAt: null };
      return { ...state, live: next, timer };
    }

    case 'LIVE_STATE': {
      const live = liveOf(state);
      if (action.payload.run !== live.run) return state;
      const next = mergeLiveState(live, action.payload.patch);
      return next === live ? state : { ...state, live: next };
    }

    case 'LIVE_STEP': {
      const live = liveOf(state);
      const step = Math.max(1, Math.min(live.steps, live.step + action.payload));
      if (step === live.step) return state;
      const next = { ...state, live: { ...live, step } };
      if (!live.freshStart || step < live.step) return next;
      return {
        ...next,
        buzzerEpoch: (state.buzzerEpoch || 0) + 1,
        buzzer: emptyBuzzer(),
        passed: null,
        timer: timerForItem(state, state.currentQuestionIndex, action.now),
        projectorView: 'question',
      };
    }

    case 'TIMER_START': {
      const seconds = Math.min(3600, Math.round(Number(action.payload) || 0));
      if (state.timer.running && seconds <= 0) return state;
      // Starting a finished timer runs the full time again.
      const left = state.timer.remaining > 0 ? state.timer.remaining : questionDuration(state);
      const remaining = seconds > 0 ? seconds : left;
      return {
        ...state,
        timer: { remaining, running: true, endsAt: action.now + remaining * 1000 },
      };
    }

    case 'TIMER_PAUSE': {
      if (!state.timer.running) return state;
      const remaining = timerSecondsLeft(state.timer, action.now);
      return { ...state, timer: { remaining, running: false, endsAt: null } };
    }

    case 'TIMER_RESET':
      return {
        ...state,
        timer: { remaining: questionDuration(state), running: false, endsAt: null },
      };

    case 'TIMER_TICK': {
      if (!state.timer?.running) return state;
      const remaining = timerSecondsLeft(state.timer, action.now);
      if (remaining === state.timer.remaining) return state;
      return { ...state, timer: { ...state.timer, remaining, running: remaining > 0 } };
    }

    case 'SET_PROJECTOR_VIEW':
      return {
        ...state,
        projectorView: action.payload,
        // The intros begin again, and so does what comes after them.
        ...(action.payload === 'intro' && state.projectorView !== 'intro' && { tables: null }),
      };

    case 'REVEAL_PROJECTOR_QUESTION':
      return { ...state, projectorQuestionRevealed: true, projectorView: 'question' };

    case 'SCORE_APPLY': {
      const { teamId, delta, label } = action.payload;
      if (!Number.isFinite(delta) || !state.teams.some((team) => team.id === teamId)) return state;
      const next = label === 'wrong' ? passOn(state, teamId, action.now) : state;
      return withEvent(state, next, action.payload, action.eventId);
    }

    // The team had no answer, so the question moves on and nobody loses points.
    case 'PASS_ON': {
      const teamId = action.payload;
      const next = passOn(state, teamId, action.now);
      if (next === state) return state;
      return withEvent(state, next, { teamId, delta: 0, label: 'pass' }, action.eventId);
    }

    // Keeps the pounces, and gives everyone else the question with a full clock.
    case 'POUNCE_CLOSE':
      if (!isPouncing(state)) return state;
      return {
        ...state,
        pounce: { answers: state.buzzer.answers },
        buzzerEpoch: (state.buzzerEpoch || 0) + 1,
        buzzer: emptyBuzzer(),
        timer: timerForItem(state, state.currentQuestionIndex, action.now),
      };

    case 'SCORE_UNDO': {
      const last = state.scoreEvents.at(-1);
      if (!last) return state;
      // Only while that question is still where the pass left it.
      const pass = last.undo?.epoch === state.buzzerEpoch ? last.undo : null;
      return {
        ...state,
        ...(pass && {
          passed: pass.passed,
          buzzer: { ...emptyBuzzer(), order: pass.order },
          buzzerEpoch: state.buzzerEpoch + 1,
        }),
        teams: state.teams.map((t) =>
          t.id === last.teamId ? { ...t, score: roundScore(t.score - last.delta) } : t,
        ),
        scoreEvents: state.scoreEvents.slice(0, -1),
      };
    }

    case 'SET_CONNECTIONS': {
      const connected = new Set(action.payload || []);
      return {
        ...state,
        teams: state.teams.map((team) => ({ ...team, connected: connected.has(team.id) })),
      };
    }

    default:
      return state;
  }
}

/**
 * The part of a quiz worth sending to the server: not who is online, not the
 * buzzer (the server owns it), and not the seconds ticking by.
 */
export function publishableContent(quiz) {
  const { syncRevision: _revision, buzzer: _buzzer, timer, teams, ...rest } = quiz;
  return JSON.stringify({
    ...rest,
    timer: timer?.endsAt ? { endsAt: timer.endsAt } : { remaining: timer?.remaining, endsAt: null },
    teams: teams?.map(({ connected: _connected, ...team }) => team),
  });
}
