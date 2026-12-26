import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { useSeen } from '../src/components/common/Pop.jsx';
import CodePart from './code/CodePart.jsx';
import Editor from './code/Editor.jsx';
import { EXAMPLES } from './code/examples.js';
import film from './film/round.mp4';
import poster from './film/round.jpg';

// It brings the whole question engine with it, so it waits until somebody is near.
const TryIt = lazy(() => import('./guides/TryIt.jsx'));

/** A round made with an AI chat, from the idea to the scores. Only its picture loads before play. */
function RoundFilm() {
  const videoRef = useRef(null);
  const [isOn, setOn] = useState(false);

  function play() {
    const video = videoRef.current;
    setOn(true);
    video.controls = true;
    video.focus({ preventScroll: true });
    // Where a browser refuses, its own controls are there now.
    video.play().catch(() => {});
  }

  return (
    <div className="pane pane-film">
      <div className="pane-bar">
        <span>make-a-round.mp4</span>
        <span className="pane-length">4:00</span>
      </div>
      <div className="pane-video">
        <video
          ref={videoRef}
          controls={isOn}
          playsInline
          preload="none"
          poster={poster}
          width={1920}
          height={1080}
          aria-label="How to make your own round with an AI chat, with a spoken guide and subtitles"
        >
          <source src={film} type="video/mp4" />
        </video>
        {!isOn && (
          <button type="button" className="btn btn-primary" onClick={play}>
            <Play size={20} fill="currentColor" aria-hidden="true" /> Play the film
          </button>
        )}
      </div>
    </div>
  );
}

/** A question type of your own: its HTML, to change on the spot, beside what the room sees. */
export default function OwnQuestion({ theme }) {
  const paneRef = useRef(null);
  const isNear = useSeen(paneRef, -40);
  const [open, setOpen] = useState(0);
  const [codes, setCodes] = useState(() => EXAMPLES.map(({ code }) => code));
  const code = codes[open];
  // The big screen follows once the typing stops for a moment.
  const [played, setPlayed] = useState(code);
  useEffect(() => {
    const timer = window.setTimeout(() => setPlayed(code), 450);
    return () => window.clearTimeout(timer);
  }, [code]);
  const isChanged = code !== EXAMPLES[open].code;

  const write = (next) => setCodes((all) => all.map((old, i) => (i === open ? next : old)));

  return (
    <CodePart
      id="customize"
      title="Want a question nobody has seen?"
      text="Build your own type in HTML, with hints, falling points and buttons only you can see. Not a coder? Fill in one of twenty ready-made games, such as a crossword or Rapid fire."
      guide="guides/questions.html"
      guideName="Read the question guide"
    >
      <RoundFilm />
      <div className="pane" ref={paneRef}>
        <div className="pane-bar" role="group" aria-label="Example questions">
          {EXAMPLES.map(({ file }, i) => (
            <button key={file} type="button" aria-pressed={i === open} onClick={() => setOpen(i)}>
              {file}
              {codes[i] !== EXAMPLES[i].code && <span aria-label=", changed"> +</span>}
            </button>
          ))}
          {isChanged && (
            <button type="button" className="pane-undo" onClick={() => write(EXAMPLES[open].code)}>
              <RotateCcw size={15} aria-hidden="true" /> Undo
            </button>
          )}
        </div>
        <Editor
          value={code}
          onChange={write}
          label={`The code of ${EXAMPLES[open].file}. Change it and the screen beside it follows.`}
        />
      </div>
      <div
        className="pane pane-screen"
        style={{
          '--screen-from': theme.colors.bgRaised,
          '--screen-to': theme.colors.bgVoid,
          '--screen-frame': theme.colors.accentPrimary,
        }}
      >
        <div className="pane-bar">
          <span>big screen</span>
          <span className="pane-live">live</span>
        </div>
        <Suspense fallback={<div className="try-screen" />}>
          {isNear ? (
            <TryIt html={played} theme={theme} key={open} />
          ) : (
            <div className="try-screen" />
          )}
        </Suspense>
      </div>
    </CodePart>
  );
}
