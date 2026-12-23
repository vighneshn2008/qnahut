import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { THEME_PRESETS } from '../../data/defaultTheme.js';
import { applyPreset, themeToCssVars } from '../../utils/theme.js';
import { Rise, RisingTitle } from '../common/Rise.jsx';
import FontChoices from './FontChoices.jsx';
import { QUESTION_TYPES } from './questionTypes.js';
import StudioStage from './StudioStage.jsx';
import { placeIn, SCROLL_STEPS, slideAt, timeAt, trialAt } from './story.js';
import TapedMess from './TapedMess.jsx';
import ThemeSwatches from './ThemeSwatches.jsx';

// How long the taped-together mess is shown, and how long the page then scrolls by itself.
const MESS_FOR = 3000;
const GLIDE_FOR = 2400;

/** One part of the story: the copy stays at the side while the studio acts it out. */
function Step({ name, title, children }) {
  const index = SCROLL_STEPS.findIndex((step) => step.name === name);
  return (
    <section
      className={`landing-set story-step ${index % 2 ? '' : 'landing-set-right'}`}
      style={{ '--screens': SCROLL_STEPS[index].screens }}
      data-set
    >
      <div className="landing-view">
        <div className="landing-copy">
          <RisingTitle inset="0px">{title}</RisingTitle>
          {children}
        </div>
      </div>
    </section>
  );
}

/**
 * The website's telling of a quiz night: the visitor moves it along by scrolling,
 * from the taped-together mess to the winner. The app plays the same scenes by
 * itself (Landing.jsx).
 */
export default function Story({ theme, setTheme, font, setFont, logo, actions, children }) {
  const pageRef = useRef(null);
  const openingRef = useRef(null);
  const studioRef = useRef(null);
  const [isMessy, setMessy] = useState(true);
  const [slide, setSlide] = useState(0);
  // The studio tries a few themes on by itself until the visitor picks one.
  const [trial, setTrial] = useState(null);
  const [hasPicked, setPicked] = useState(false);
  const own = THEME_PRESETS.findIndex(({ name }) => name === theme.name);
  const ownRef = useRef(own);
  ownRef.current = own;

  const shownTheme = useMemo(
    () => (trial === null || hasPicked ? theme : applyPreset(theme, THEME_PRESETS[trial])),
    [hasPicked, theme, trial],
  );
  const trialVars = useMemo(
    () => (shownTheme === theme ? undefined : themeToCssVars(shownTheme)),
    [shownTheme, theme],
  );

  function pick(next) {
    setPicked(true);
    setTheme(next);
  }

  const handleStudio = useCallback((studio) => {
    studioRef.current = studio;
    if (!studio) pageRef.current?.classList.add('no-3d');
    window.dispatchEvent(new Event('scroll'));
  }, []);

  useEffect(() => {
    function handleScroll() {
      const height = window.innerHeight;
      const studio = studioRef.current;
      const sections = [...pageRef.current.querySelectorAll('[data-set]')].map((section) =>
        section.getBoundingClientRect(),
      );

      const through = Math.max(0, -sections[0].top / (sections[0].height - height));
      const tear = Math.min(1, Math.max(0, (through - 0.06) / 0.54));
      // Restyling the page costs time, so only while something is falling.
      const { style } = openingRef.current;
      if (style.getPropertyValue('--tear') !== tear.toFixed(4)) {
        style.setProperty('--tear', tear.toFixed(4));
      }
      setMessy(tear < 0.72);

      const place = placeIn(sections, height);
      const leave = Math.min(1, place.position).toFixed(3);
      if (style.getPropertyValue('--leave') !== leave) style.setProperty('--leave', leave);
      const time = timeAt(place);
      const nextSlide = slideAt(place, QUESTION_TYPES.length);
      setSlide(nextSlide ?? 0);
      setTrial(trialAt(time, ownRef.current));
      studio?.setCovered(tear < 0.4);
      studio?.setStory(time, nextSlide);
      studio?.setScroll(place.position);
      // No need to draw the studio once the page below covers it.
      if (sections.at(-1).bottom < 0) studio?.stop();
      else studio?.start();
    }
    function handleMove(event) {
      if (event.pointerType === 'touch') return;
      studioRef.current?.setPointer(
        (event.clientX / window.innerWidth) * 2 - 1,
        (event.clientY / window.innerHeight) * 2 - 1,
      );
    }
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    window.addEventListener('pointermove', handleMove);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      window.removeEventListener('pointermove', handleMove);
    };
  }, []);

  // The studio already has the brand's font, so only a change has to be told.
  const { display } = font;
  const lettersRef = useRef(display);
  useEffect(() => {
    if (lettersRef.current === display) return;
    lettersRef.current = display;
    studioRef.current?.setFont(display);
  }, [display]);

  // The mess falls apart by itself, unless the visitor is already on the move.
  useEffect(() => {
    if (window.scrollY > 0 || window.location.hash) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let frame;
    const timer = window.setTimeout(() => {
      if (window.scrollY > 0) return;
      const start = performance.now();
      const end = (openingRef.current.offsetHeight - window.innerHeight) * 0.85;
      function glide(now) {
        const t = Math.min(1, Math.max(0, (now - start) / GLIDE_FOR));
        window.scrollTo({ top: end * t * t * (3 - 2 * t), behavior: 'instant' });
        if (t < 1) frame = requestAnimationFrame(glide);
      }
      frame = requestAnimationFrame(glide);
    }, MESS_FOR);
    function stop() {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    }
    const signs = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    signs.forEach((sign) => window.addEventListener(sign, stop, { passive: true }));
    return () => {
      stop();
      signs.forEach((sign) => window.removeEventListener(sign, stop));
    };
  }, []);

  return (
    <main ref={pageRef} className="landing">
      <div className="story" style={{ ...trialVars, '--story-title': display }}>
        <StudioStage theme={shownTheme} onReady={handleStudio} />

        <section className="landing-opening" ref={openingRef} data-set>
          <div className={`landing-poster ${isMessy ? 'is-messy' : ''}`}>
            <div className="landing-copy">
              <p className="landing-logo">
                <img src={logo} alt="" />
                QNAHUT
              </p>
              <RisingTitle as="h1">Your quiz night deserves a studio</RisingTitle>
              <Rise turn={2}>
                One free app for the questions, the buzzers and the scores. Less effort than a PPT,
                with no accounts and no internet.
              </Rise>
              <div className="landing-actions">{actions}</div>
            </div>
            <TapedMess scrubbed />
            <p className="landing-hint" aria-hidden="true">
              Scroll <ArrowDown size={20} />
            </p>
          </div>
        </section>

        <Step name="type" title="Just type your questions">
          <Rise turn={2} inset="0px">
            Write the question and the answer. QNAHUT turns them into a finished slide, so there is
            no graphic design to do.
          </Rise>
        </Step>

        <Step name="types" title="Put anything on the board">
          <ul className="landing-types">
            {QUESTION_TYPES.map(([title, body], index) => (
              <li key={title} className={index === slide ? 'is-active' : undefined}>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ul>
        </Step>

        <Step name="theme" title="Choose a theme">
          <Rise turn={2} inset="0px">
            One click changes your quiz, the big screen and every phone. Try it on this page.
          </Rise>
          <ThemeSwatches theme={shownTheme} setTheme={pick} />
          <FontChoices font={font} setFont={setFont} />
        </Step>

        <Step name="join" title="Teams join with their phones">
          <Rise turn={2} inset="0px">
            They scan a code and the phone becomes their buzzer, with nothing to install. If one
            drops off the Wi-Fi, it comes back with its points.
          </Rise>
        </Step>

        <Step name="master" title="You are the quiz master">
          <Rise turn={2} inset="0px">
            Start the timer, show the answer and move on from one desk. Prefer to walk around? Your
            phone works as a remote, locked with your password.
          </Rise>
        </Step>

        <Step name="buzz" title="First press wins">
          <Rise turn={2} inset="0px">
            Your computer decides the order, so a wrong clock on somebody’s phone never steals a
            round.
          </Rise>
        </Step>

        <Step name="scores" title="Scores land while they cheer">
          <Rise turn={2} inset="0px">
            One tap gives the points and the leaderboard moves. Negative marking, partial credit and
            undo are built in.
          </Rise>
        </Step>
      </div>

      {children}
    </main>
  );
}
