import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, RotateCcw } from 'lucide-react';
import Button from '../../src/components/common/Button.jsx';
import { DEFAULT_THEME } from '../../src/data/defaultTheme.js';
import { buildFrameDocument, loadFrameFonts } from '../../src/live/frameDocument.js';
import './try-it.css';

/** Where the examples' pictures and sounds live, and where this copy of the site has them. */
const PUBLISHED = 'https://vighneshn2008.github.io/qnahut/examples/';

const TEAMS = [
  { id: 'a', name: 'Night Owls', score: 0, kind: 'team' },
  { id: 'b', name: 'Tea Party', score: 0, kind: 'team' },
  { id: 'c', name: 'Maya', score: 0, kind: 'solo' },
];
/** What the teams would have typed, for examples that compare answers. */
const ANSWERS = { a: '300', b: '324', c: '410' };
const POINTS = { right: 10, wrong: -5 };

const START = { step: 1, state: {}, revealed: false, teams: TEAMS, options: {}, points: null };

/** One example from the guide, played with three made-up teams. */
export default function TryIt({ html, theme = DEFAULT_THEME }) {
  const [run, setRun] = useState(0);
  // Other code or other colours make a new screen.
  const key = [run, html, JSON.stringify(theme.colors)].join('|');
  return <Play key={key} html={html} theme={theme} onRestart={() => setRun(run + 1)} />;
}

function Play({ html, theme, onRestart }) {
  const [quiz, setQuiz] = useState(START);
  const { step, state, revealed, teams, options } = quiz;
  const steps = options.steps || 1;
  const list = [options.points ?? []].flat();
  const right = quiz.points?.right ?? list[Math.min(step, list.length) - 1] ?? POINTS.right;
  const wrong = quiz.points?.wrong ?? options.wrong ?? POINTS.wrong;

  const patch = (change) =>
    setQuiz((now) => ({ ...now, ...(typeof change === 'function' ? change(now) : change) }));
  const move = (by) =>
    patch((now) => ({
      step: Math.min(now.options.steps || 1, Math.max(1, now.step + by)),
      points: null,
    }));

  const handlers = {
    setup: ({ points, ...rest }) =>
      patch((now) =>
        // setPoints() arrives as a setup with one number, once the question is under way.
        typeof points === 'number' && Object.keys(rest).join() === 'wrong'
          ? { points: { right: points, wrong: rest.wrong } }
          : { options: { ...now.options, ...rest, ...(points !== undefined && { points }) } },
      ),
    state: (change) => patch((now) => ({ state: { ...now.state, ...change } })),
    step: move,
    score: (teamId, points) =>
      patch((now) => ({
        teams: now.teams.map((team) =>
          team.id === teamId ? { ...team, score: team.score + Number(points) } : team,
        ),
      })),
    answer: (isShown) => patch({ revealed: isShown }),
  };

  const view = useMemo(
    () => ({
      step,
      steps,
      state,
      revealed,
      points: { right, wrong },
      teams,
      buzzes: [],
      answers: ANSWERS,
      timer: { seconds: 30, running: false },
    }),
    [step, steps, state, revealed, right, wrong, teams],
  );
  const hasButtons = /\sdata-host\b/.test(html);
  const canReveal = /\sdata-answer\b|\brevealed\b/.test(html);

  return (
    <div className="try-it">
      <Screen role="screen" html={html} theme={theme} view={view} />
      <div className="try-desk">
        <Screen
          role="host"
          html={html}
          theme={theme}
          view={view}
          handlers={handlers}
          hidden={!hasButtons}
        />
        <div className="try-row">
          {steps > 1 && (
            <Button variant="primary" disabled={step >= steps || revealed} onClick={() => move(1)}>
              Next {String(options.stepName || 'hint').toLowerCase()}
            </Button>
          )}
          {canReveal && (
            <Button
              variant={steps > 1 ? undefined : 'primary'}
              icon={revealed ? EyeOff : Eye}
              onClick={() => patch({ revealed: !revealed })}
            >
              {revealed ? 'Hide answer' : 'Show answer'}
            </Button>
          )}
          <Button variant="ghost" icon={RotateCcw} onClick={onRestart}>
            Start again
          </Button>
          <span role="status">
            {options.points !== undefined || quiz.points ? `Worth ${right}` : ''}
            {teams.some(({ score }) => score)
              ? teams.map(({ name, score }) => `${name} ${score}`).join(', ')
              : ''}
          </span>
        </div>
      </div>
    </div>
  );
}

function Screen({ role, html, theme, view, handlers = {}, hidden = false }) {
  const frameRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [height, setHeight] = useState(60);
  const [srcDoc] = useState(() => {
    const local = html.replaceAll(PUBLISHED, new URL('../examples/', window.location.href).href);
    // The question itself is beside the desk already, so the desk only gets the buttons.
    const onlyButtons =
      '<style>body > :not([data-host], script, style) { display: none !important }</style>';
    return buildFrameDocument({
      question: {
        id: 'try',
        type: 'html',
        text: '',
        answer: '',
        pointsCorrect: POINTS.right,
        pointsWrong: POINTS.wrong,
        htmlContent: role === 'host' ? local + onlyButtons : local,
      },
      theme,
      role,
      view,
    });
  });
  const handlersRef = useRef(handlers);
  handlersRef.current = { ...handlers, height: (value) => setHeight(Math.ceil(Number(value))) };

  useEffect(() => {
    function handleMessage({ source, data }) {
      if (source !== frameRef.current?.contentWindow || !data?.qnahut) return;
      if (data.qnahut === 'ready') {
        setReady(true);
        loadFrameFonts().then((fonts) => source.postMessage({ qnahut: 'fonts', fonts }, '*'));
      } else if (role === 'host' && Object.hasOwn(handlersRef.current, data.qnahut)) {
        handlersRef.current[data.qnahut](...data.args);
      }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [role]);

  useEffect(() => {
    if (ready) frameRef.current?.contentWindow?.postMessage({ qnahut: 'view', view }, '*');
  }, [ready, view]);

  return (
    <iframe
      ref={frameRef}
      title={role === 'host' ? 'Buttons on your desk' : 'The big screen'}
      srcDoc={srcDoc}
      sandbox="allow-scripts"
      allow="autoplay"
      hidden={hidden}
      className={role === 'host' ? undefined : 'try-screen'}
      style={role === 'host' ? { height } : undefined}
    />
  );
}
