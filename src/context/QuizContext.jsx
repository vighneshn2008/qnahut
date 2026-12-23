import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { importQuizPackage } from '../utils/quizPackage.js';
import { createQuizStore, selectQuiz } from '../store/quizStore.js';
import { publishableContent } from '../state/quizReducer.js';
import * as storage from '../utils/storage.js';
import {
  connectQuiz,
  createPublisher,
  ensureHostKey,
  fetchActiveQuiz,
  getHostKey,
  getScreenKey,
  loadTeamSession,
  readDeepLink,
  saveTeamSession,
  serverNow,
  setHostKey,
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
  const timer = saved.timer?.endsAt ? saved.timer : { ...saved.timer, running: false };
  return { buzzerEpoch: 0, ...saved, timer, buzzer: { locked: false, order: [], answers: {} } };
}

async function loadInitialQuiz(role, deepLink) {
  if (role !== 'host') return null;
  return loadSavedQuiz(deepLink.quizId || storage.getActiveQuizId());
}

function QuizStateProvider({ children, deepLink, startRole }) {
  const quiz = useSelector(selectQuiz);
  const dispatch = useDispatch();
  const [role, setRole] = useState(startRole);
  const [teamSession, setTeamSession] = useState(loadTeamSession);
  const [remoteQuizId, setRemoteQuizId] = useState(deepLink.quizId);
  const [remoteKey, setRemoteKey] = useState(
    () => deepLink.key || (deepLink.quizId && getHostKey(deepLink.quizId)) || null,
  );
  const [syncError, setSyncError] = useState('');
  const [online, setOnline] = useState(true);

  const quizRef = useRef(quiz);
  quizRef.current = quiz;
  const roleRef = useRef(role);
  roleRef.current = role;
  /** The content the server is known to have, so echoes aren't sent back. */
  const syncedRef = useRef(null);
  const savedRef = useRef(null);
  const deferredRef = useRef(null);
  const socketRef = useRef(null);

  const receiveState = useCallback(
    (message) => {
      const incoming = { ...message.quiz, syncRevision: message.revision };
      syncedRef.current = publishableContent(incoming);
      dispatch({ type: 'LOAD_QUIZ', payload: incoming });
    },
    [dispatch],
  );

  const publisher = useMemo(
    () =>
      createPublisher({
        onAccepted: (quizId, { revision, screenKey }) => {
          setScreenKey(quizId, screenKey);
          setSyncError('');
          dispatch({ type: 'SYNCED', payload: { quizId, revision } });
        },
        // Someone else (the phone remote) changed the quiz first; take theirs.
        onConflict: receiveState,
        onError: (error) => setSyncError(error.message),
      }),
    [dispatch, receiveState],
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
  const { quizId: subQuizId, key: subKey, teamId: subTeamId } = subscription || {};

  useEffect(() => {
    if (!subQuizId) return undefined;
    const socket = connectQuiz(
      { quizId: subQuizId, key: subKey, teamId: subTeamId },
      {
        onStatus: setOnline,
        onDenied: () => {
          if (roleRef.current === 'team') {
            saveTeamSession(null);
            setTeamSession(null);
            dispatch({ type: 'RESET' });
          } else if (roleRef.current === 'remote') {
            setRemoteKey(null);
            dispatch({ type: 'RESET' });
          } else {
            setSyncError('This browser is not the host of the running quiz.');
          }
        },
        onMessage: (message) => {
          if (message.type === 'STATE') {
            if (message.screenKey) setScreenKey(subQuizId, message.screenKey);
            const known = quizRef.current?.syncRevision || 0;
            const isController = roleRef.current === 'host' || roleRef.current === 'remote';
            if (!isController) receiveState(message);
            else if (publisher.isBusy()) deferredRef.current = message;
            else if (message.revision > known || quizRef.current?.id !== subQuizId) {
              receiveState(message);
            }
          } else if (message.type === 'BUZZER') {
            dispatch({ type: 'SERVER_BUZZER', payload: message.buzzer });
          } else if (message.type === 'PRESENCE') {
            dispatch({ type: 'SET_CONNECTIONS', payload: message.teamIds });
          }
        },
      },
    );
    socketRef.current = socket;
    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [dispatch, publisher, receiveState, subQuizId, subKey, subTeamId]);

  /* ---- Saving and publishing the host's changes ------------------------- */

  useEffect(() => {
    if (!quiz || (role !== 'host' && role !== 'remote')) return;

    // A change that arrived while we were sending, and is newer than ours.
    const deferred = deferredRef.current;
    if (deferred && !publisher.isBusy()) {
      deferredRef.current = null;
      if (deferred.revision > (quiz.syncRevision || 0)) {
        receiveState(deferred);
        return;
      }
    }

    const content = publishableContent(quiz);
    const { buzzer, ...rest } = quiz;
    // Saved with its revision, so a reload resumes without a false conflict.
    const version = `${quiz.syncRevision}|${content}`;
    if (role === 'host' && version !== savedRef.current) {
      savedRef.current = version;
      storage
        .saveQuiz({ ...rest, teams: rest.teams.map((team) => ({ ...team, connected: false })) })
        .catch(() =>
          setSyncError('This quiz could not be saved in the browser. Export a package to keep it.'),
        );
    }
    if (content === syncedRef.current) return;
    syncedRef.current = content;
    publisher.publish(rest, buzzer);
  }, [publisher, quiz, receiveState, role]);

  // The server forgets everything when it restarts; offer it the quiz again.
  useEffect(() => {
    if (online || role !== 'host') return undefined;
    const timer = window.setInterval(() => {
      const current = quizRef.current;
      if (!current || publisher.isBusy()) return;
      const { buzzer, ...rest } = current;
      publisher.publish(rest, buzzer);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [online, publisher, role]);

  /* ---- Actions ----------------------------------------------------------- */

  const actions = useMemo(() => {
    const dispatchNow = (type, payload) => dispatch({ type, payload, now: serverNow() });

    function loadQuiz(nextQuiz) {
      publisher.reset();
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
      /** The demo is an ordinary package, built by scripts/make-demo-package.mjs. */
      loadDemo: async () => {
        const response = await fetch('/demo.qnahutpkg.zip');
        if (!response.ok) throw new Error('The demo could not be opened.');
        const { quiz: demo, theme } = await importQuizPackage(await response.blob());
        loadQuiz({ ...demo, theme });
      },
      reset: () => {
        publisher.reset();
        syncedRef.current = null;
        storage.setActiveQuizId(null);
        setSyncError('');
        setRole(null);
        dispatch({ type: 'RESET' });
      },
      /** Switches this tab between hosting, joining and remote control. */
      enterRole: (nextRole) => {
        if (nextRole === roleRef.current) return;
        roleRef.current = nextRole;
        setRole(nextRole);
        dispatch({ type: 'RESET' });
      },
      joinAsTeam: (session) => {
        saveTeamSession(session);
        dispatch({ type: 'RESET' });
        setTeamSession(session);
        setRole('team');
      },
      leaveTeam: () => {
        saveTeamSession(null);
        setTeamSession(null);
        dispatch({ type: 'RESET' });
      },
      unlockRemote: (quizId, key) => {
        setHostKey(quizId, key);
        setRemoteQuizId(quizId);
        setRemoteKey(key);
      },
      findRemoteQuiz: async () => {
        const active = await fetchActiveQuiz();
        if (!active) return;
        setRemoteQuizId((current) => current || active.id);
        setRemoteKey((current) => current || getHostKey(active.id));
      },

      updateTeams: (payload) => dispatch({ type: 'UPDATE_TEAMS', payload }),
      updateMeta: (payload) => dispatch({ type: 'UPDATE_META', payload }),
      updateModes: (payload) => dispatch({ type: 'UPDATE_MODES', payload }),
      updateTheme: (payload) => {
        if (roleRef.current === 'host') dispatch({ type: 'UPDATE_THEME', payload });
      },
      addQuestion: (item, index) => dispatchNow('ADD_QUESTION', { item, index }),
      updateQuestion: (id, patch) => dispatch({ type: 'UPDATE_QUESTION', payload: { id, patch } }),
      deleteQuestion: (id) => dispatchNow('DELETE_QUESTION', id),
      moveQuestion: (id, to) => dispatchNow('MOVE_QUESTION', { id, to }),
      gotoQuestion: (index) => dispatchNow('GOTO_QUESTION', index),
      nextQuestion: () => dispatchNow('NEXT_QUESTION'),
      prevQuestion: () => dispatchNow('PREV_QUESTION'),
      timerStart: () => dispatchNow('TIMER_START'),
      timerStartFrom: (seconds) => dispatchNow('TIMER_START', seconds),
      timerPause: () => dispatchNow('TIMER_PAUSE'),
      timerReset: () => dispatchNow('TIMER_RESET'),
      timerTick: () => dispatchNow('TIMER_TICK'),
      setProjectorView: (payload) => dispatch({ type: 'SET_PROJECTOR_VIEW', payload }),
      revealProjectorQuestion: () => dispatch({ type: 'REVEAL_PROJECTOR_QUESTION' }),
      resetBuzzer: () => dispatch({ type: 'BUZZER_RESET' }),
      buzz: () => socketRef.current?.send({ type: 'BUZZ', epoch: quizRef.current?.buzzerEpoch }),
      submitTeamAnswer: (text) =>
        socketRef.current?.send({ type: 'ANSWER', epoch: quizRef.current?.buzzerEpoch, text }),
      stepLive: (direction) => dispatchNow('LIVE_STEP', direction),
      setupLive: (run, options) => dispatch({ type: 'LIVE_SETUP', payload: { run, options } }),
      setLiveState: (run, patch) => dispatch({ type: 'LIVE_STATE', payload: { run, patch } }),
      applyScore: (teamId, delta, label) =>
        dispatch({ type: 'SCORE_APPLY', payload: { teamId, delta, label } }),
      undoScore: () => dispatch({ type: 'SCORE_UNDO' }),
    };
  }, [dispatch, publisher]);

  const value = useMemo(
    () => ({
      quiz,
      role,
      teamSession,
      remoteQuizId,
      remoteKey,
      syncError,
      online,
      isRemoteMirror: startRole === 'screen',
      ...actions,
    }),
    [quiz, role, teamSession, remoteQuizId, remoteKey, syncError, online, startRole, actions],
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
