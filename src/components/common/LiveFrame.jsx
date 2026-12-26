import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { buildFrameDocument, loadFrameFonts } from '../../live/frameDocument.js';
import { currentPoints, liveOf } from '../../state/live.js';

/**
 * An HTML question in a sandboxed frame. As `host` (the desk and the remote)
 * its scripts may change points, scores and the clock; as `screen` they only
 * watch. Everything they can ask for is in `handlers` below.
 */
export default function LiveFrame({ question, role, revealed = false, className = '' }) {
  const { quiz } = useQuiz();
  const { theme } = useTheme();
  const { run } = liveOf(quiz);
  // A new frame for every showing, edit and theme, never for a score or a tick.
  const key = [question.id, run, question.edit || 0, JSON.stringify(theme.colors)].join('|');
  return (
    <Frame
      key={key}
      question={question}
      role={role}
      theme={theme}
      revealed={revealed}
      className={className}
    />
  );
}

// The desk and the remote both run the question. The desk sets it up, and the remote only
// if the desk hasn't by now, so that they don't get in each other's way.
const DESK_SETS_UP_MS = 800;

function useFrameView(quiz, revealed) {
  const { step, steps, state } = liveOf(quiz);
  const { teams, buzzer, timer } = quiz;
  const { right, wrong } = currentPoints(quiz);
  const seconds = timer?.remaining ?? 0;
  const running = timer?.running === true;
  return useMemo(() => {
    const order = buzzer?.order || [];
    return {
      step,
      steps,
      state,
      revealed,
      points: { right, wrong },
      teams: teams.map(({ id, name, score, kind }) => ({ id, name, score, kind })),
      buzzes: order.map(({ teamId, time }) => ({
        teamId,
        name: teams.find((team) => team.id === teamId)?.name,
        after: (time - order[0].time) / 1000,
      })),
      answers: buzzer?.answers || {},
      timer: { seconds, running },
    };
  }, [step, steps, state, revealed, right, wrong, teams, buzzer, seconds, running]);
}

function Frame({ question, role, theme, revealed, className }) {
  const { quiz, role: seat, ...actions } = useQuiz();
  const { run } = liveOf(quiz);
  const view = useFrameView(quiz, revealed);
  const frameRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [height, setHeight] = useState(180);
  const [srcDoc] = useState(() => buildFrameDocument({ question, theme, role, view }));

  const waitRef = useRef(0);
  useEffect(() => () => window.clearTimeout(waitRef.current), []);

  const handlersRef = useRef(null);
  handlersRef.current = {
    height: (value) => setHeight(Math.min(2000, Math.max(60, Math.ceil(Number(value) || 0)))),
    setup: (options) => {
      if (seat !== 'remote' || liveOf(quiz).ready) return actions.setupLive(run, options);
      waitRef.current = window.setTimeout(() => actions.setupLive(run, options), DESK_SETS_UP_MS);
      return undefined;
    },
    state: (patch) => actions.setLiveState(run, patch),
    step: (direction) => actions.stepLive(direction < 0 ? -1 : 1),
    score: (teamId, points, label) =>
      actions.applyScore(teamId, Number(points), String(label || 'html').slice(0, 40)),
    clearBuzzes: actions.resetBuzzer,
    answer: (show) => actions.setProjectorView(show ? 'answer' : 'question'),
    startTimer: (seconds) =>
      Number(seconds) > 0 ? actions.timerStartFrom(Number(seconds)) : actions.timerStart(),
    pauseTimer: actions.timerPause,
    resetTimer: actions.timerReset,
    key: (name) => window.dispatchEvent(new KeyboardEvent('keydown', { key: String(name) })),
  };

  useLayoutEffect(() => {
    function handleMessage({ source, data }) {
      if (source !== frameRef.current?.contentWindow || !data?.qnahut) return;
      if (data.qnahut === 'ready') setReady(true);
      else if (
        (role === 'host' || data.qnahut === 'key') &&
        Object.hasOwn(handlersRef.current, data.qnahut)
      ) {
        handlersRef.current[data.qnahut](...(Array.isArray(data.args) ? data.args : []));
      }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [role]);

  useEffect(() => {
    if (ready) frameRef.current?.contentWindow?.postMessage({ qnahut: 'view', view }, '*');
  }, [ready, view]);

  useEffect(() => {
    if (!ready) return;
    loadFrameFonts().then((fonts) =>
      frameRef.current?.contentWindow?.postMessage({ qnahut: 'fonts', fonts }, '*'),
    );
  }, [ready]);

  return (
    <iframe
      ref={frameRef}
      title={question.text || 'HTML question'}
      srcDoc={srcDoc}
      // Its own origin: scripts run, but can't read this page or its keys.
      sandbox="allow-scripts"
      allow="autoplay"
      className={`live-frame ${className}`}
      style={role === 'host' ? { height } : undefined}
    />
  );
}
