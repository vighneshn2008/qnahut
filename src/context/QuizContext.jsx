import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Provider, useDispatch, useSelector, useStore } from 'react-redux';
import { createQuizStore, selectQuiz } from '../store/quizStore.js';
import { publishableContent } from '../state/quizReducer.js';
import { createUnsent } from '../state/unsent.js';
import { uid } from '../utils/id.js';
import * as storage from '../utils/storage.js';
import { restoreMedia, sendMedia, storeUploads, uploadsIn } from '../utils/media.js';
import {
  connectQuiz,
  createPublisher,
  ensureHostKey,
  fetchActiveQuiz,
  getHostKey,
  getRemoteKey,
  getScreenKey,
  hashPassword,
  loadTeamSession,
  readDeepLink,
  saveTeamSession,
  serverNow,
  setRemoteKey as rememberRemoteKey,
  setScreenKey,
} from '../utils/sync.js';

const QuizContext = createContext(null);

/**
 * What this tab is for. `host` and `remote` may change the quiz; `screen` (the
 * projector) and `team` only watch what the server sends them.
 */
function initialRole(deepLink) {
  const { pathname } = window.location;
  if (deepLink.view === 'projector' && deepLink.quizId) return 'screen';
  if (pathname === '/quiz' || pathname === '/host') return 'host';
  if (pathname === '/remote') return 'remote';
  if (pathname === '/team' || pathname === '/join') return 'team';
  return null;
}

/** A saved quiz, with the parts that aren't saved filled back in. */
async function loadSavedQuiz(quizId) {
  const saved = await storage.loadQuiz(quizId);
  if (!saved) return null;
  await restoreMedia(saved).catch(() => {});
  const timer = saved.timer?.endsAt ? saved.timer : { ...saved.timer, running: false };
  return { buzzerEpoch: 0, ...saved, timer, buzzer: { locked: false, order: [], answers: {} } };
}

async function loadInitialQuiz(role, deepLink) {
  if (role !== 'host') return null;
  return loadSavedQuiz(deepLink.quizId || storage.getActiveQuizId());
}

/** Files the uploads and hashes the password. Returns only what has to change. */
export async function prepareQuiz(quiz) {
  const swaps = await storeUploads(quiz, quiz.id);
  const passwordHash = quiz.hostPassword ? await hashPassword(quiz.hostPassword) : null;
  return { swaps: [...swaps], hashed: quiz.hostPassword, passwordHash };
}

/** Keeps saving the newest version, without a queue of older ones behind it. */
function createSaver(onError) {
  let next = null;
  let writing = Promise.resolve();
  let busy = false;
  async function save(quiz) {
    next = quiz;
    if (busy) return;
    busy = true;
    while (next) {
      const current = next;
      next = null;
      writing = storage.saveQuiz(current).catch(onError);
      await writing;
    }
    busy = false;
  }
  return {
    save,
    /** Drops what is waiting and settles once nothing is being written any more. */
    stop: () => {
      next = null;
      return writing;
    },
  };
}

function QuizStateProvider({ children, deepLink, startRole }) {
  const quiz = useSelector(selectQuiz);
  const dispatch = useDispatch();
  const store = useStore();
  const [role, setRole] = useState(startRole);
  const [teamSession, setTeamSession] = useState(loadTeamSession);
  const [remoteQuizId, setRemoteQuizId] = useState(deepLink.quizId);
  const [remoteKey, setRemoteKey] = useState(
    () => (deepLink.quizId && getRemoteKey(deepLink.quizId)) || null,
  );
  const [screenCode, setScreenCode] = useState('');
  const [watchers, setWatchers] = useState({ remotes: 0, screens: 0 });
  const [syncError, setSyncError] = useState('');
  const [online, setOnline] = useState(true);
  /** When teams stop waiting for a closed quiz, 'over' after that, else null. */
  const [ended, setEnded] = useState(null);
  const freshRef = useRef(false);

  const quizRef = useRef(quiz);
  quizRef.current = quiz;
  const roleRef = useRef(role);
  roleRef.current = role;
  const remoteKeyRef = useRef(remoteKey);
  remoteKeyRef.current = remoteKey;
  /** The content the server is known to have, so echoes aren't sent back. */
  const syncedRef = useRef(null);
  const savedRef = useRef(null);
  const deferredRef = useRef(null);
  const socketRef = useRef(null);
  const [unsent] = useState(createUnsent);
  /** What the desk does with a key pressed on the big screen. */
  const keyListenerRef = useRef(null);
  /** Uploads that could not be filed. They are sent inside the quiz instead. */
  const unfiledRef = useRef(new Set());
  const [filing, setFiling] = useState(false);

  const receiveState = useCallback(
    (message) => {
      const incoming = { ...message.quiz, syncRevision: message.revision };
      syncedRef.current = publishableContent(incoming);
      dispatch({ type: 'LOAD_QUIZ', payload: incoming });
    },
    [dispatch],
  );

  /** Takes a newer quiz over, and keeps what was done here in the meantime. */
  const catchUp = useCallback(
    (message) => {
      receiveState(message);
      unsent.redo(() => selectQuiz(store.getState()), dispatch);
    },
    [dispatch, receiveState, store, unsent],
  );

  const publisher = useMemo(
    () =>
      createPublisher({
        getKey: (quizId) =>
          roleRef.current === 'remote' ? remoteKeyRef.current : ensureHostKey(quizId),
        sendMedia: (ids) => sendMedia(ids, quizRef.current?.id),
        onAccepted: (quizId, { revision, buzzerEpoch }, mark) => {
          unsent.sent(mark);
          setSyncError('');
          dispatch({ type: 'SYNCED', payload: { quizId, revision, buzzerEpoch } });
        },
        // Someone else, such as the phone remote, changed the quiz first.
        onConflict: catchUp,
        onError: (error) => setSyncError(error.message),
      }),
    [catchUp, dispatch, unsent],
  );

  /* ---- Which quiz, and with which key, to subscribe to ------------------ */

  let subscription = null;
  if (role === 'host' && quiz?.id) {
    subscription = { quizId: quiz.id, key: ensureHostKey(quiz.id) };
  } else if (role === 'remote' && remoteQuizId && remoteKey) {
    subscription = { quizId: remoteQuizId, key: remoteKey };
  } else if (role === 'screen') {
    const key = deepLink.key || getScreenKey(deepLink.quizId) || getHostKey(deepLink.quizId);
    if (key) subscription = { quizId: deepLink.quizId, key };
  } else if (role === 'team' && teamSession) {
    subscription = {
      quizId: teamSession.quizId,
      key: teamSession.teamKey,
      teamId: teamSession.teamId,
    };
  }
  /** Sends the quiz to a server that doesn't have it: a new one, or one restarted. */
  const offerQuiz = useCallback(() => {
    const current = quizRef.current;
    if (roleRef.current !== 'host' || !current || publisher.isBusy()) return;
    if (syncedRef.current === null) return; // not ready to be sent yet
    const { buzzer, ...rest } = current;
    publisher.publish(rest, buzzer, { mark: unsent.mark() });
  }, [publisher, unsent]);

  const { quizId: subQuizId, key: subKey, teamId: subTeamId } = subscription || {};

  useEffect(() => {
    if (!subQuizId) return undefined;
    setEnded(null);
    const socket = connectQuiz(
      { quizId: subQuizId, key: subKey, teamId: subTeamId },
      {
        onStatus: setOnline,
        onUnknownQuiz: offerQuiz,
        onEnded: setEnded,
        onOver: () => {
          setEnded('over');
          if (roleRef.current === 'team') saveTeamSession(null);
          else if (roleRef.current === 'remote') rememberRemoteKey(subQuizId, null);
        },
        onDenied: () => {
          if (roleRef.current === 'team') {
            saveTeamSession(null);
            setTeamSession(null);
            dispatch({ type: 'RESET' });
          } else if (roleRef.current === 'remote') {
            rememberRemoteKey(subQuizId, null);
            setRemoteKey(null);
            dispatch({ type: 'RESET' });
          } else {
            setSyncError('This browser is not the host of the running quiz.');
          }
        },
        onMessage: (message) => {
          if (message.type === 'STATE') {
            if (message.screenKey) setScreenKey(subQuizId, message.screenKey);
            if (message.screenCode) setScreenCode(message.screenCode);
            const known = quizRef.current?.syncRevision || 0;
            const isController = roleRef.current === 'host' || roleRef.current === 'remote';
            if (!isController) receiveState(message);
            else if (publisher.isBusy()) deferredRef.current = message;
            else if (message.revision > known || quizRef.current?.id !== subQuizId) {
              catchUp(message);
            }
          } else if (message.type === 'BUZZER') {
            dispatch({ type: 'SERVER_BUZZER', payload: message.buzzer });
          } else if (message.type === 'KEY') {
            keyListenerRef.current?.(message.key);
          } else if (message.type === 'PRESENCE') {
            dispatch({ type: 'SET_CONNECTIONS', payload: message.teamIds });
            setWatchers({ remotes: message.remotes || 0, screens: message.screens || 0 });
          }
        },
      },
    );
    socketRef.current = socket;
    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [catchUp, dispatch, offerQuiz, publisher, receiveState, subQuizId, subKey, subTeamId]);

  /* ---- Saving and publishing the host's changes ------------------------- */

  const saver = useMemo(
    () =>
      createSaver(() =>
        setSyncError('This quiz could not be kept in the browser. Save it to a file.'),
      ),
    [],
  );

  // New uploads and a new password are swapped for a link and a hash first, so
  // neither is ever sent or saved with the quiz.
  const needsFiling =
    role === 'host' &&
    Boolean(quiz) &&
    (Boolean(quiz.hostPassword) ||
      uploadsIn(quiz).some((upload) => !unfiledRef.current.has(upload)));

  useEffect(() => {
    if (!needsFiling || filing) return;
    setFiling(true);
    const current = quizRef.current;
    prepareQuiz(current)
      .then((prepared) => {
        if (quizRef.current?.id === current.id) {
          dispatch({ type: 'QUIZ_PREPARED', payload: prepared });
        }
        setFiling(false);
      })
      .catch((error) => {
        // Without an answer the server is away, so try again. A refusal is final.
        if (error.status) uploadsIn(current).forEach((upload) => unfiledRef.current.add(upload));
        window.setTimeout(() => setFiling(false), 1500);
      });
  }, [dispatch, filing, needsFiling]);

  useEffect(() => {
    if (!quiz || (role !== 'host' && role !== 'remote')) return;
    // There is a newer one already, which comes by here in a moment.
    if (selectQuiz(store.getState()) !== quiz) return;

    // A change that arrived while we were sending, and is newer than ours.
    const deferred = deferredRef.current;
    if (deferred && !publisher.isBusy()) {
      deferredRef.current = null;
      if (deferred.revision > (quiz.syncRevision || 0)) {
        catchUp(deferred);
        return;
      }
    }

    const content = publishableContent(quiz);
    const { buzzer, ...rest } = quiz;
    // Saved with its revision, so a reload resumes without a false conflict.
    const version = `${quiz.syncRevision}|${content}`;
    if (role === 'host' && version !== savedRef.current) {
      savedRef.current = version;
      saver.save({ ...rest, teams: rest.teams.map((team) => ({ ...team, connected: false })) });
    }
    if (needsFiling) return;
    if (content === syncedRef.current) {
      if (!publisher.isBusy()) unsent.sent(unsent.mark());
      return;
    }
    syncedRef.current = content;
    publisher.publish(rest, buzzer, { fresh: freshRef.current, mark: unsent.mark() });
    freshRef.current = false;
  }, [catchUp, needsFiling, publisher, quiz, role, saver, store, unsent]);

  /* ---- Actions ----------------------------------------------------------- */

  const actions = useMemo(() => {
    /** Does something to the quiz, and remembers it until the server has it. */
    const act = (action) => {
      const before = selectQuiz(store.getState());
      dispatch(action);
      const isController = roleRef.current === 'host' || roleRef.current === 'remote';
      if (before && isController && selectQuiz(store.getState()) !== before) {
        unsent.note(action, before);
      }
    };
    const actNow = (type, payload, more) => act({ type, payload, now: serverNow(), ...more });

    /** With `fresh`, this copy replaces what the server kept of an earlier opening. */
    function loadQuiz(nextQuiz, { fresh = false } = {}) {
      freshRef.current = fresh;
      publisher.reset();
      unsent.clear();
      syncedRef.current = null;
      deferredRef.current = null;
      storage.setActiveQuizId(nextQuiz.id);
      setSyncError('');
      setRole('host');
      dispatch({ type: 'LOAD_QUIZ', payload: { buzzerEpoch: 0, ...nextQuiz } });
    }

    return {
      loadQuiz,
      /** Picks the host's saved quiz back up, e.g. after browser Back. */
      resumeHost: async () => {
        roleRef.current = 'host';
        setRole('host');
        dispatch({ type: 'RESET' });
        const saved = await loadSavedQuiz(storage.getActiveQuizId());
        if (saved && roleRef.current === 'host') loadQuiz(saved);
      },
      reset: () => {
        publisher.reset();
        unsent.clear();
        syncedRef.current = null;
        storage.setActiveQuizId(null);
        setSyncError('');
        setRole(null);
        dispatch({ type: 'RESET' });
        return saver.stop();
      },
      /** Switches this tab between hosting, joining and remote control. */
      enterRole: (nextRole) => {
        if (nextRole === roleRef.current) return;
        roleRef.current = nextRole;
        unsent.clear();
        setRole(nextRole);
        dispatch({ type: 'RESET' });
      },
      joinAsTeam: (session) => {
        saveTeamSession(session);
        setEnded(null);
        dispatch({ type: 'RESET' });
        setTeamSession(session);
        setRole('team');
      },
      leaveTeam: () => {
        setEnded(null);
        saveTeamSession(null);
        setTeamSession(null);
        dispatch({ type: 'RESET' });
      },
      unlockRemote: (quizId, key) => {
        rememberRemoteKey(quizId, key);
        setRemoteQuizId(quizId);
        setRemoteKey(key);
      },
      findRemoteQuiz: async () => {
        const active = await fetchActiveQuiz();
        if (!active) return;
        setRemoteQuizId((current) => current || active.id);
        setRemoteKey((current) => current || getRemoteKey(active.id));
      },

      setHostPassword: async (password) => {
        const passwordHash = password ? await hashPassword(password) : '';
        act({ type: 'UPDATE_META', payload: { passwordHash } });
        return passwordHash;
      },
      /** Signs out every phone remote; each needs the password again. */
      disconnectRemotes: () =>
        act({
          type: 'UPDATE_META',
          payload: { remoteEpoch: (quizRef.current?.remoteEpoch || 0) + 1 },
        }),
      updateTeams: (payload) => act({ type: 'UPDATE_TEAMS', payload }),
      updateMeta: (payload) => act({ type: 'UPDATE_META', payload }),
      updateAllQuestions: (payload) => act({ type: 'UPDATE_ALL_QUESTIONS', payload }),
      updateTheme: (payload) => {
        if (roleRef.current === 'host') act({ type: 'UPDATE_THEME', payload });
      },
      addQuestion: (item, index) => actNow('ADD_QUESTION', { item, index }),
      updateQuestion: (id, patch) => act({ type: 'UPDATE_QUESTION', payload: { id, patch } }),
      deleteQuestion: (id) => actNow('DELETE_QUESTION', id),
      moveQuestion: (id, to) => actNow('MOVE_QUESTION', { id, to }),
      gotoQuestion: (index) => actNow('GOTO_QUESTION', index),
      gotoQuestionById: (id) => {
        const index = quizRef.current?.questions.findIndex((item) => item.id === id);
        // The slide already on screen keeps its timer and buzzes.
        if (index >= 0 && index !== quizRef.current.currentQuestionIndex) {
          actNow('GOTO_QUESTION', index);
        }
      },
      nextQuestion: () => actNow('NEXT_QUESTION'),
      prevQuestion: () => actNow('PREV_QUESTION'),
      timerStart: () => actNow('TIMER_START'),
      timerStartFrom: (seconds) => actNow('TIMER_START', seconds),
      timerPause: () => actNow('TIMER_PAUSE'),
      timerReset: () => actNow('TIMER_RESET'),
      timerTick: () => dispatch({ type: 'TIMER_TICK', now: serverNow() }),
      setProjectorView: (payload) => act({ type: 'SET_PROJECTOR_VIEW', payload }),
      revealProjectorQuestion: () => act({ type: 'REVEAL_PROJECTOR_QUESTION' }),
      resetBuzzer: () => act({ type: 'BUZZER_RESET' }),
      buzz: () => socketRef.current?.send({ type: 'BUZZ', epoch: quizRef.current?.buzzerEpoch }),
      submitTeamAnswer: (text) =>
        socketRef.current?.send({ type: 'ANSWER', epoch: quizRef.current?.buzzerEpoch, text }),
      /** On the big screen: every team has been introduced. */
      introsDone: () => socketRef.current?.tell({ type: 'INTROS_DONE' }),
      pickSquare: (square) => socketRef.current?.tell({ type: 'PICK', square }),
      stepLive: (direction) => actNow('LIVE_STEP', direction),
      setupLive: (run, options) => act({ type: 'LIVE_SETUP', payload: { run, options } }),
      setLiveState: (run, patch) => act({ type: 'LIVE_STATE', payload: { run, patch } }),
      applyScore: (teamId, delta, label) =>
        actNow('SCORE_APPLY', { teamId, delta, label }, { eventId: uid('evt') }),
      passOn: (teamId) => actNow('PASS_ON', teamId, { eventId: uid('evt') }),
      closePounce: () => actNow('POUNCE_CLOSE'),
      undoScore: () => act({ type: 'SCORE_UNDO' }),
      /** On the big screen: hands a key to the desk. On the desk: says what they do. */
      sendKey: (key) => socketRef.current?.tell({ type: 'KEY', key }),
      onScreenKey: (listener) => {
        keyListenerRef.current = listener;
        return () => {
          keyListenerRef.current = null;
        };
      },
    };
  }, [dispatch, publisher, saver, store, unsent]);

  const value = useMemo(
    () => ({
      quiz,
      role,
      teamSession,
      remoteQuizId,
      remoteKey,
      syncError,
      online,
      ended,
      screenCode,
      watchers,
      isRemoteMirror: startRole === 'screen',
      ...actions,
    }),
    [
      quiz,
      role,
      teamSession,
      remoteQuizId,
      remoteKey,
      syncError,
      online,
      ended,
      screenCode,
      watchers,
      startRole,
      actions,
    ],
  );

  return <QuizContext.Provider value={value}>{children}</QuizContext.Provider>;
}

export function QuizProvider({ children }) {
  const deepLink = useMemo(() => readDeepLink(), []);
  const startRole = useMemo(() => initialRole(deepLink), [deepLink]);
  const [store, setStore] = useState(null);

  useEffect(() => {
    let active = true;
    loadInitialQuiz(startRole, deepLink).then((saved) => {
      if (active) setStore(createQuizStore(saved));
    });
    return () => {
      active = false;
    };
  }, [deepLink, startRole]);

  if (!store) return null;

  return (
    <Provider store={store}>
      <QuizStateProvider deepLink={deepLink} startRole={startRole}>
        {children}
      </QuizStateProvider>
    </Provider>
  );
}

export function useQuiz() {
  const ctx = useContext(QuizContext);
  if (!ctx) throw new Error('useQuiz must be used within a QuizProvider');
  return ctx;
}
