import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { THEME_PRESETS } from '../../data/defaultTheme.js';
import { applyPreset, themeToCssVars } from '../../utils/theme.js';
import { Pop, PopTitle } from '../common/Pop.jsx';
import FontChoices from './FontChoices.jsx';
import LoadingTape from './LoadingTape.jsx';
import { QUESTION_TYPES } from './questionTypes.js';
import { playStageSound } from './stageSounds.js';
import StudioStage from './StudioStage.jsx';
import { placeIn, SCROLL_STEPS, slideAt, timeAt, trialAt } from './story.js';
import TapedMess from './TapedMess.jsx';
import ThemeSwatches from './ThemeSwatches.jsx';

// When the title takes over from the flat picture of the taped-together mess.
const FLAT_MESS_FOR = 5200;

/** One part of the story: the copy stays at the side while the studio acts it out. */
function Step({ name, title, picture, children }) {
  const index = SCROLL_STEPS.findIndex((step) => step.name === name);
  return (
    <section
      className={`landing-set story-step is-${name} ${index % 2 ? '' : 'landing-set-right'}`}
      style={{ '--screens': SCROLL_STEPS[index].screens }}
      data-set
    >
      <div className="landing-view">
        <div className="landing-copy">
          <PopTitle inset={0}>{title}</PopTitle>
          {children}
        </div>
        {picture}
      </div>
    </section>
  );
}

/**
 * The website's telling of a quiz night: the visitor moves it along by scrolling,
 * from the taped-together mess to the winner. The app plays the same scenes by
 * itself (Landing.jsx). With `isLoud` all of it can be heard. Where there is no 3D,
 * a `Picture` of the app stands beside each part, in the theme named `pictures`.
 */
export default function Story({
  theme,
  setTheme,
  font,
  setFont,
  logo,
  actions,
  onStudio,
  isLoud,
  Picture,
  pictures,
  children,
}) {
  const pageRef = useRef(null);
  const openingRef = useRef(null);
  const studioRef = useRef(null);
  const tellRef = useRef(onStudio);
  tellRef.current = onStudio;
  const [has3d, setHas3d] = useState(true);
  // Without 3D the taped-together mess is a flat picture.
  const [isFlat, setFlat] = useState(false);
  const [isLoading, setLoading] = useState(true);
  // The title comes on with the stage, once the show has opened.
  const [isOpen, setOpen] = useState(false);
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
    tellRef.current?.(studio);
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isAtTop = window.scrollY < window.innerHeight * 0.3 && !window.location.hash;
    if (!studio) setHas3d(false);
    if (isStill || !isAtTop) setOpen(true);
    else if (studio) studio.playOpening();
    else setFlat(true);
    if (!studio) setLoading(false);
    window.dispatchEvent(new Event('scroll'));
  }, []);

  const isLoudRef = useRef(isLoud);
  isLoudRef.current = isLoud;
  const handleMoment = useCallback((name, detail) => {
    if (name === 'flicker') setLoading(false);
    if (name === 'bang' || name === 'open') setOpen(true);
    if (isLoudRef.current) playStageSound(name, detail);
  }, []);

  // Whoever turns the sound on at the top of the page has missed the best part of it.
  useEffect(() => {
    if (isLoud && studioRef.current?.openAgain()) setOpen(false);
  }, [isLoud]);

  useEffect(() => {
    if (!isFlat) return undefined;
    const timer = window.setTimeout(() => setOpen(true), FLAT_MESS_FOR);
    return () => window.clearTimeout(timer);
  }, [isFlat]);

  useEffect(() => {
    const onControl = (event) => event.target.closest?.('button, a, input, [role="dialog"]');

    function handleScroll() {
      const height = window.innerHeight;
      const studio = studioRef.current;
      const sets = [...pageRef.current.querySelectorAll('[data-set]')];
      const sections = sets.map((section) => section.getBoundingClientRect());
      // Between two scenes the copy steps aside, so nothing is in the way of the camera.
      sets.forEach((section, i) => {
        const { top, bottom } = sections[i];
        const enter = 1.35 - (2 * top) / height;
        const exit = 1 - (2.6 * (height - bottom)) / height;
        const here = Math.min(1, Math.max(0, Math.min(enter, exit))).toFixed(3);
        if (i && section.style.getPropertyValue('--here') !== here)
          section.style.setProperty('--here', here);
      });

      const { style } = openingRef.current;
      const place = placeIn(sections, height);
      const leave = Math.min(1, place.position).toFixed(3);
      if (style.getPropertyValue('--leave') !== leave) style.setProperty('--leave', leave);
      const time = timeAt(place);
      const nextSlide = slideAt(place, QUESTION_TYPES.length);
      setSlide(nextSlide ?? 0);
      setTrial(trialAt(time, ownRef.current));
      if (!studio) return;
      studio.setStory(time, nextSlide);
      studio.setScroll(place.position, place.through);
      // Further down, some parts of the page are windows onto the same stage.
      const act = [...pageRef.current.querySelectorAll('[data-act]')].find((part) => {
        const { top, bottom } = part.getBoundingClientRect();
        return top < height && bottom > 0;
      });
      studio.setAct(act ? act.dataset.act : 'story');
      const button = act?.querySelector('[data-buzzer]')?.getBoundingClientRect();
      if (button) {
        const { left, top, width } = button;
        studio.setSpot(left + width / 2, top + button.height / 2, width);
      }
      // No need to draw the studio while the page covers it.
      if (sections.at(-1).bottom < 0 && !act) studio.stop();
      else studio.start();
    }
    function handleMove(event) {
      const studio = studioRef.current;
      if (!studio || event.pointerType === 'touch') return;
      studio.setPointer(
        (event.clientX / window.innerWidth) * 2 - 1,
        (event.clientY / window.innerHeight) * 2 - 1,
      );
      const isOver = !onControl(event) && studio.canPress(event.clientX, event.clientY);
      pageRef.current?.classList.toggle('over-player', isOver);
    }
    // The letters and the teams can be pressed.
    function handleClick(event) {
      if (!onControl(event)) studioRef.current?.press(event.clientX, event.clientY);
    }
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('click', handleClick);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('click', handleClick);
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

  const picture = (name, look = '') =>
    has3d ? null : (
      <div className={`story-picture ${look}`}>
        <Picture name={name} themeName={shownTheme === theme ? pictures : shownTheme.name} alt="" />
      </div>
    );

  return (
    <main ref={pageRef} className={has3d ? 'landing' : 'landing no-3d'}>
      <div className="story" style={{ ...trialVars, '--story-title': display }}>
        <StudioStage theme={shownTheme} onReady={handleStudio} onMoment={handleMoment} />

        <section className="landing-opening" ref={openingRef} data-set>
          <div className={`landing-poster ${isOpen ? '' : 'is-messy'}`}>
            <div className="landing-copy">
              <p className="landing-logo">
                <img src={logo} alt="" />
                QNAHUT
              </p>
              <PopTitle as="h1">Your quiz night deserves a studio</PopTitle>
              <Pop turn={2}>
                One free app for the questions, the buzzers and the scores. Less effort than a PPT,
                with no accounts and no internet.
              </Pop>
              <div className="landing-actions">{actions}</div>
            </div>
            {isLoading && !isOpen && <LoadingTape />}
            {isFlat && <TapedMess />}
            <p className="landing-aloud">
              Hosting a quiz shouldn’t mean duct-taping a PPT, a whiteboard and a buzzer together.
            </p>
          </div>
        </section>

        <Step name="type" title="Just type your questions" picture={picture('write')}>
          <Pop turn={2} inset={0}>
            Write the question and the answer. QNAHUT turns them into a finished slide, so there is
            no graphic design to do.
          </Pop>
        </Step>

        <Step name="types" title="Put anything on the board" picture={picture('question')}>
          <ul className="landing-types">
            {QUESTION_TYPES.map(([title, body], index) => (
              <li key={title} className={index === slide ? 'is-active' : undefined}>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ul>
        </Step>

        <Step name="theme" title="Choose a theme" picture={picture('buzzed')}>
          <Pop turn={2} inset={0}>
            One click changes your quiz, the big screen and every phone. Try it on this page.
          </Pop>
          <ThemeSwatches theme={shownTheme} setTheme={pick} />
          <FontChoices font={font} setFont={setFont} />
        </Step>

        <Step
          name="join"
          title="Teams join with their phones"
          picture={picture('phone-buzz', 'is-phone')}
        >
          <Pop turn={2} inset={0}>
            They scan a code and the phone becomes their buzzer, with nothing to install. If one
            drops off the Wi-Fi, it comes back with its points.
          </Pop>
        </Step>

        <Step name="master" title="You are the quiz master" picture={picture('desk')}>
          <Pop turn={2} inset={0}>
            Start the timer, show the answer and move on from one desk. Prefer to walk around? Your
            phone works as a remote, locked with your password.
          </Pop>
        </Step>

        <Step name="buzz" title="First press wins" picture={picture('phone-first', 'is-phone')}>
          <Pop turn={2} inset={0}>
            Your computer decides the order, so a wrong clock on somebody’s phone never steals a
            round.
          </Pop>
        </Step>

        <Step name="scores" title="Scores land while they cheer" picture={picture('scores')}>
          <Pop turn={2} inset={0}>
            One tap gives the points and the leaderboard moves. Negative marking, partial credit and
            undo are built in.
          </Pop>
        </Step>
      </div>

      {children}
    </main>
  );
}
