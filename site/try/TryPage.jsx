import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Play } from 'lucide-react';
import logo from '../../public/logo.png';
import Button from '../../src/components/common/Button.jsx';
import SoundButton from '../../src/components/common/SoundButton.jsx';
import StudioStage from '../../src/components/landing/StudioStage.jsx';
import { DEFAULT_THEME } from '../../src/data/defaultTheme.js';
import { usePageColour } from '../../src/hooks/usePageColour.js';
import { playSound, switchSound, wakeSound } from '../../src/utils/sound.js';
import { themeToCssVars } from '../../src/utils/theme.js';
import Downloads from '../Downloads.jsx';
import { LAYOUTS, SCREENS, viewOf } from './layout.js';
import { letEverybodyIn, setUpDesk, tryOut } from './tryOut.js';

/** So long a visitor plays before the camera makes them the quiz master: 0.3 minutes. */
const PLAY_FOR = 18_000;
/** Nobody is pulled away in the middle of a press. */
const AFTER_PRESS = 900;
/** The flight into the big screen, and then the walk up to the quiz master, on the stage. */
const FLIGHT = 1500;
const WALK = 3900;

const isCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAMES = Object.keys(SCREENS);
const eachScreen = (task) => Object.values(tryOut.screens).forEach(task);

// Only once, however often React puts the page up.
const desk = setUpDesk();
let everybody;

function useWindowSize() {
  const read = () => ({
    width: document.documentElement.clientWidth,
    height: window.innerHeight,
  });
  const [size, setSize] = useState(read);
  useEffect(() => {
    const handleResize = () => setSize(read());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  return size;
}

/** One device on the set. Its name is a button that brings it closer. */
function Device({ name, at, isUp, isClose, isAway, scale, onLook }) {
  const { title, says, size } = SCREENS[name];
  const [isLit, setLit] = useState(false);
  const part = at.w / size[0];
  tryOut.screens[name].ratio = Math.min(2, window.devicePixelRatio) * part * scale;
  const Icon = isClose ? Minimize2 : Maximize2;
  return (
    <figure
      className={`try-device is-${name} ${isLit ? 'is-lit' : ''} ${isAway ? 'is-away' : ''}`}
      style={{ left: at.x, top: at.y, width: at.w, height: at.h }}
    >
      <figcaption>
        <button
          type="button"
          onClick={onLook}
          aria-label={isClose ? 'Back to all screens' : `Look closer: ${title}, ${says}`}
        >
          <strong>{title}</strong> <span>{says}</span>
          <Icon size={20} aria-hidden="true" />
        </button>
      </figcaption>
      <div className="try-glass">
        {isUp && (
          <iframe
            src={`./screen.html?as=${name}`}
            title={`${title}: ${says}`}
            style={{ width: size[0], height: size[1], transform: `scale(${part})` }}
            onLoad={() => setLit(true)}
          />
        )}
      </div>
    </figure>
  );
}

export default function TryPage() {
  const [up, setUp] = useState([]);
  const [isLoud, setLoud] = useState(true);
  // The screen a visitor looks at from close by.
  const [close, setClose] = useState(null);
  // 'play', then 'flight' into the big screen, 'walk' up to the quiz master and 'yours'.
  const [step, setStep] = useState('play');
  const [startedAt, setStartedAt] = useState(null);
  const [isAgain, setAgain] = useState(false);
  const lastPressRef = useRef(0);
  const studioRef = useRef(null);
  const endRef = useRef(null);
  const { width, height } = useWindowSize();
  const cssVars = useMemo(() => themeToCssVars(DEFAULT_THEME), []);
  usePageColour(DEFAULT_THEME);

  const isWide = width > height * 1.05 && width >= 900;
  const { size, at, words } = LAYOUTS[isWide ? 'wide' : 'tall'];

  useEffect(() => {
    let isHere = true;
    desk
      .then(() => {
        if (isHere) setUp(['desk']);
        everybody ||= letEverybodyIn();
        return everybody;
      })
      .then(() => isHere && setUp(NAMES));
    return () => {
      isHere = false;
    };
  }, []);

  useEffect(() => {
    eachScreen((screen) => {
      screen.onUse = () => {
        lastPressRef.current = performance.now();
        setStartedAt((before) => before ?? performance.now());
      };
    });
  }, []);

  /* ---- The ending ---- */

  const goTo = useCallback((next) => {
    setClose(null);
    setStep(next);
  }, []);

  useEffect(() => {
    if (startedAt === null || isAgain || step !== 'play') return undefined;
    let timer;
    function look() {
      const now = performance.now();
      const wait = Math.max(startedAt + PLAY_FOR, lastPressRef.current + AFTER_PRESS) - now;
      if (wait > 0) timer = window.setTimeout(look, wait);
      else goTo(isCalm() ? 'yours' : 'flight');
    }
    look();
    return () => window.clearTimeout(timer);
  }, [startedAt, isAgain, step, goTo]);

  useEffect(() => {
    const studio = studioRef.current;
    if (step === 'flight') {
      playSound('open');
      const timer = window.setTimeout(() => setStep(studio ? 'walk' : 'yours'), FLIGHT);
      return () => window.clearTimeout(timer);
    }
    if (step === 'walk') {
      eachScreen((screen) => screen.setHidden?.(true));
      studio.start();
      studio.setAct('master');
      playSound('welcome');
      const timer = window.setTimeout(() => setStep('yours'), WALK);
      return () => window.clearTimeout(timer);
    }
    if (step === 'yours') {
      eachScreen((screen) => screen.setHidden?.(true));
      playSound('winner');
      endRef.current?.focus({ preventScroll: true });
    }
    return undefined;
  }, [step]);

  function playOn() {
    setAgain(true);
    studioRef.current?.stop();
    studioRef.current?.setAct('story');
    eachScreen((screen) => screen.setHidden?.(false));
    setStep('play');
  }

  const handleStudio = useCallback((studio) => {
    studioRef.current = studio;
    // It waits, ready, until it is needed.
    window.setTimeout(() => studio?.stop(), 400);
  }, []);

  /* ---- The camera ---- */

  useEffect(() => {
    if (!close) return undefined;
    const handleKey = (event) => event.key === 'Escape' && setClose(null);
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [close]);

  const isPlaying = step === 'play';
  const isStill = isPlaying && !close;
  // While all six are there, a page that is taller than the window simply scrolls.
  const whole = isWide
    ? viewOf({ x: 0, y: 0, w: size[0], h: size[1] }, { width, height })
    : { x: 0, y: 0, scale: width / size[0] };
  let view = whole;
  if (!isPlaying) view = viewOf(at.big, { width, height, top: window.scrollY, isCover: true });
  else if (close) {
    const { x, y, w, h } = at[close];
    const rect = { x: x - 20, y: y - 66, w: w + 40, h: h + 86 };
    view = viewOf(rect, { width, height, top: window.scrollY });
  }

  function changeSound(next) {
    tryOut.isLoud = next;
    switchSound(next);
    eachScreen((screen) => screen.setSound?.(next));
    if (next) wakeSound();
    setLoud(next);
  }

  const isOver = step === 'walk' || step === 'yours';
  return (
    <div className={`app-root site try-page is-${step}`} style={cssVars}>
      <main
        className="try-floor"
        style={{ height: isWide ? height : size[1] * whole.scale }}
        inert={isPlaying ? undefined : ''}
      >
        <div
          className="try-set"
          style={{
            width: size[0],
            height: size[1],
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          <header className="try-bar">
            <a className="topbar-brand" href="./">
              <img src={logo} alt="" />
              <span>QNAHUT</span>
            </a>
            <SoundButton isOn={isLoud} onChange={changeSound} />
          </header>
          <div
            className={`try-words ${isStill ? '' : 'is-away'}`}
            style={{ left: words.x, top: words.y, width: words.w, minHeight: words.h }}
          >
            <h1>Try it on the web</h1>
            <p>Six screens, one quiz. Use any of them, and the others follow.</p>
            <ul>
              <li>Press a team’s buzzer</li>
              <li>Give the points on your laptop</li>
              <li>Go to the next question with the remote</li>
            </ul>
          </div>
          {NAMES.map((name) => (
            <Device
              key={name}
              name={name}
              at={at[name]}
              scale={whole.scale}
              isUp={up.includes(name)}
              isClose={close === name}
              isAway={(close && close !== name) || (!isPlaying && name !== 'big')}
              onLook={() => setClose(close === name ? null : name)}
            />
          ))}
        </div>
      </main>

      <div className={`try-stage ${isOver ? 'is-on' : ''}`} aria-hidden={!isOver}>
        {up.length > 1 && <StudioStage theme={DEFAULT_THEME} onReady={handleStudio} />}
      </div>
      {step === 'yours' && (
        <section className="try-yours" ref={endRef} tabIndex={-1} aria-labelledby="yours-title">
          <h2 id="yours-title">The stage is yours!</h2>
          <p>Download now</p>
          <div className="landing-actions">
            <Downloads />
          </div>
          <div className="try-after">
            <Button variant="ghost" icon={Play} onClick={playOn}>
              Keep playing
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
