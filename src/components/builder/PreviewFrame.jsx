import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Eye, Undo2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';
import { buildFrameDocument, loadFrameFonts } from '../../live/frameDocument.js';
import { applySetup, emptyLive } from '../../state/live.js';

const SAMPLE_TEAMS = ['Team 1', 'Team 2', 'Team 3'].map((name, i) => ({
  id: `sample-${i}`,
  name,
  score: 0,
  kind: 'team',
}));

/**
 * What a game or an HTML question looks like on the big screen, with its own
 * steps to try out. It is not connected to the quiz: nothing here can score.
 */
export function usePreview(item) {
  const [live, setLive] = useState(emptyLive);
  const [revealed, setRevealed] = useState(false);
  const points = live.points?.[live.step - 1] ?? live.points?.at(-1) ?? item.pointsCorrect;
  const view = {
    step: live.step,
    steps: live.steps,
    state: {},
    revealed,
    points: { right: points, wrong: item.pointsWrong },
    teams: SAMPLE_TEAMS,
    buzzes: [],
    answers: {},
    timer: { seconds: item.timer, running: false },
  };
  return {
    view,
    stepName: (live.stepName || 'hint').toLowerCase(),
    hasSteps: live.steps > 1,
    worth: live.points ? points : null,
    canReveal: live.showsAnswer,
    revealed,
    setup: (options) => setLive((now) => applySetup(now, options)),
    move: (by) =>
      setLive((now) => ({ ...now, step: Math.max(1, Math.min(now.steps, now.step + by)) })),
    toggleAnswer: () => setRevealed((now) => !now),
  };
}

export function PreviewFrame({ item, preview }) {
  const { theme } = useTheme();
  const { view } = preview;
  const frameRef = useRef(null);
  const [loads, setLoads] = useState(0);
  const viewRef = useRef(view);
  viewRef.current = view;
  const setupRef = useRef(null);
  setupRef.current = preview.setup;

  const { htmlContent, inputs, preset, data, text, answer, pointsCorrect, pointsWrong } = item;
  const srcDoc = useMemo(
    () =>
      buildFrameDocument({
        question: { htmlContent, inputs, preset, data, text, answer, pointsCorrect, pointsWrong },
        theme,
        role: 'screen',
        view: viewRef.current,
        preview: true,
      }),
    [htmlContent, inputs, preset, data, text, answer, pointsCorrect, pointsWrong, theme],
  );

  useEffect(() => {
    function handleMessage({ source, data: message }) {
      if (source !== frameRef.current?.contentWindow || !message?.qnahut) return;
      if (message.qnahut === 'ready') setLoads((count) => count + 1);
      else if (message.qnahut === 'setup') setupRef.current(message.args?.[0]);
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const viewText = JSON.stringify(view);
  useEffect(() => {
    if (!loads) return;
    const message = { qnahut: 'view', view: JSON.parse(viewText) };
    frameRef.current?.contentWindow?.postMessage(message, '*');
  }, [loads, viewText]);

  useEffect(() => {
    if (!loads) return;
    loadFrameFonts().then((fonts) =>
      frameRef.current?.contentWindow?.postMessage({ qnahut: 'fonts', fonts }, '*'),
    );
  }, [loads]);

  return (
    <iframe
      ref={frameRef}
      className="live-frame"
      title="Preview"
      srcDoc={srcDoc}
      sandbox="allow-scripts"
    />
  );
}

/** Steps through the preview, so the whole question can be checked while writing it. */
export function PreviewControls({ preview }) {
  const { view, stepName, hasSteps, worth, canReveal, revealed, move, toggleAnswer } = preview;
  if (!hasSteps && !canReveal) return null;
  return (
    <div className="preview-controls" role="group" aria-label="Try it out">
      {hasSteps && (
        <>
          <button
            type="button"
            onClick={() => move(-1)}
            disabled={view.step === 1}
            aria-label={`Go back one ${stepName}`}
            title={`Go back one ${stepName}`}
          >
            <Undo2 size={16} aria-hidden="true" />
          </button>
          <span>
            {stepName[0].toUpperCase() + stepName.slice(1)} {view.step} of {view.steps}
            {worth !== null && `, ${worth} points`}
          </span>
          <button type="button" onClick={() => move(1)} disabled={view.step === view.steps}>
            Next {stepName} <ChevronRight size={16} aria-hidden="true" />
          </button>
        </>
      )}
      {canReveal && (
        <button type="button" onClick={toggleAnswer} aria-pressed={revealed}>
          <Eye size={16} aria-hidden="true" /> {revealed ? 'Hide answer' : 'Show answer'}
        </button>
      )}
    </div>
  );
}
