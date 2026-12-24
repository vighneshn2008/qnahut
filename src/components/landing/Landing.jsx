import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import Button from '../common/Button.jsx';
import { Pop, PopTitle } from '../common/Pop.jsx';
import SoundButton from '../common/SoundButton.jsx';
import { hush, switchSound, wakeSound } from '../../utils/sound.js';
import LoadingTape from './LoadingTape.jsx';
import { QUESTION_TYPES } from './questionTypes.js';
import { playAskedSound, playStageSound } from './stageSounds.js';
import { placeIn } from './story.js';
import StudioStage from './StudioStage.jsx';
import ThemeSwatches from './ThemeSwatches.jsx';

const INTRO_KEY = 'qnahut:intro-seen';
const BOARD_SECTION = 2;

function wantsIntro() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return !window.sessionStorage.getItem(INTRO_KEY);
  } catch {
    return false;
  }
}

/**
 * The tour of QNAHUT: the intro, then a walk around the studio. The app shows it
 * on the first start. The website tells the same story by scrolling (Story.jsx).
 */
export default function Landing({ theme, setTheme, actions, finalAction }) {
  const pageRef = useRef(null);
  const studioRef = useRef(null);
  const [introPlaying, setIntroPlaying] = useState(wantsIntro);
  const [isLoading, setLoading] = useState(introPlaying);
  const [isLoud, setLoud] = useState(true);
  const [caption, setCaption] = useState('');
  const [slide, setSlide] = useState(0);
  const introRef = useRef(introPlaying);
  introRef.current = introPlaying;
  // The whole intro can be heard, up to the points at its end. After it only what the
  // visitor does makes a sound.
  const isHeardRef = useRef(introPlaying);

  const endIntro = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_KEY, '1');
    } catch {
      // Private windows simply see the intro again.
    }
    setIntroPlaying(false);
  }, []);

  const handleStudio = useCallback(
    (studio) => {
      studioRef.current = studio;
      if (!studio) {
        pageRef.current?.classList.add('no-3d');
        endIntro();
      } else if (introRef.current) {
        studio.playIntro({ onPress: endIntro, onCaption: setCaption });
      } else {
        studio.playRound();
      }
      // Picks up where the page is, if it was already scrolled.
      window.dispatchEvent(new Event('scroll'));
    },
    [endIntro],
  );

  const handleMoment = useCallback((moment, detail) => {
    if (moment === 'flicker') setLoading(false);
    if (isHeardRef.current) playStageSound(moment, detail);
    else playAskedSound(moment, detail);
    if (moment === 'correct') isHeardRef.current = false;
  }, []);

  useEffect(() => {
    if (!introPlaying) return undefined;
    wakeSound(true);
    switchSound(isLoud);
    return () => switchSound(true);
  }, [introPlaying, isLoud]);

  const skipIntro = useCallback(() => {
    isHeardRef.current = false;
    hush();
    studioRef.current?.skipIntro();
    endIntro();
  }, [endIntro]);

  // The page must never stay hidden, even if the 3D is slow or paused.
  useEffect(() => {
    if (!introPlaying) return undefined;
    const timeout = window.setTimeout(endIntro, 60000);
    function handleKey(event) {
      if (event.key === 'Escape') skipIntro();
    }
    window.addEventListener('keydown', handleKey);
    document.documentElement.classList.add('intro-playing');
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('keydown', handleKey);
      document.documentElement.classList.remove('intro-playing');
    };
  }, [introPlaying, endIntro, skipIntro]);

  // Scrolling flies the camera from one part of the set to the next. It waits
  // at each part for as long as that section's copy stays pinned.
  useEffect(() => {
    function handleScroll() {
      const height = window.innerHeight;
      const sections = [...pageRef.current.querySelectorAll('[data-set]')].map((section) =>
        section.getBoundingClientRect(),
      );
      const { position } = placeIn(sections, height);
      const board = sections[BOARD_SECTION];
      const through = -board.top / Math.max(1, board.height - height);
      const last = QUESTION_TYPES.length - 1;
      const nextSlide = Math.min(last, Math.max(0, Math.floor(through * QUESTION_TYPES.length)));
      setSlide(nextSlide);
      studioRef.current?.setSlide(nextSlide);
      studioRef.current?.setScroll(position);
      // No need to draw the studio once the page below covers it.
      if (sections.at(-1).bottom < 0) studioRef.current?.stop();
      else studioRef.current?.start();
    }
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, []);

  // The teams in the scene are real controls: click one and it buzzes.
  useEffect(() => {
    const onControl = (event) => event.target.closest?.('button, a, input, [role="dialog"]');

    function handleMove(event) {
      const studio = studioRef.current;
      if (!studio || event.pointerType === 'touch') return;
      studio.setPointer(
        (event.clientX / window.innerWidth) * 2 - 1,
        (event.clientY / window.innerHeight) * 2 - 1,
      );
      const over = !onControl(event) && studio.playerAt(event.clientX, event.clientY) >= 0;
      pageRef.current?.classList.toggle('over-player', over);
    }
    function handleClick(event) {
      const studio = studioRef.current;
      if (!studio || onControl(event)) return;
      const player = studio.playerAt(event.clientX, event.clientY);
      if (player >= 0) studio.buzz(player);
    }
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('click', handleClick);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('click', handleClick);
    };
  }, []);

  function replayIntro() {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!studioRef.current) return;
    isHeardRef.current = true;
    setIntroPlaying(true);
    studioRef.current.playIntro({ onPress: endIntro, onCaption: setCaption });
  }

  return (
    <main
      ref={pageRef}
      className={`landing ${introPlaying ? 'is-intro' : ''} ${introPlaying && caption ? 'has-caption' : ''}`}
    >
      <StudioStage theme={theme} onReady={handleStudio} onMoment={handleMoment} />
      {introPlaying && isLoading && (
        <div className="landing-loading">
          <LoadingTape />
        </div>
      )}

      <section className="landing-set landing-hero" data-set>
        <div className="landing-view">
          <div className="landing-copy">
            <PopTitle as="h1">Your quiz night deserves a studio</PopTitle>
            <Pop turn={2}>
              Questions on the projector, a buzzer on every phone, scores the moment you give them.
              All on your own Wi-Fi, with no accounts and no internet.
            </Pop>
            <div className="landing-actions">{actions}</div>
          </div>
        </div>
      </section>

      <section className="landing-set landing-set-right" data-set>
        <div className="landing-view">
          <div className="landing-copy">
            <PopTitle>First press wins</PopTitle>
            <Pop turn={2}>
              Teams scan a code and their phones become buzzers. Your computer decides the order, so
              a wrong clock on somebody&apos;s phone never steals a round.
            </Pop>
          </div>
        </div>
      </section>

      <section className="landing-set landing-set-long" data-set>
        <div className="landing-view">
          <div className="landing-copy">
            <PopTitle>Put anything on the board</PopTitle>
            <ul className="landing-types">
              {QUESTION_TYPES.map(([title, body], index) => (
                <li key={title} className={index === slide ? 'is-active' : undefined}>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="landing-set landing-set-right" data-set>
        <div className="landing-view">
          <div className="landing-copy">
            <PopTitle>You are the quiz master</PopTitle>
            <Pop turn={2}>
              Start the timer, show the answer, move on and give points from one desk. Prefer to
              walk around? Your phone works as a remote, locked with your password.
            </Pop>
          </div>
        </div>
      </section>

      <section className="landing-set" data-set>
        <div className="landing-view">
          <div className="landing-copy">
            <PopTitle>Scores land while they cheer</PopTitle>
            <Pop turn={2}>
              One tap gives the points and the leaderboard moves. Negative marking, partial credit
              and undo are built in.
            </Pop>
          </div>
        </div>
      </section>

      <section className="landing-set landing-finale" data-set>
        <div className="landing-view">
          <div className="landing-copy">
            <PopTitle>Change theme</PopTitle>
            <Pop turn={2}>One click changes your quiz, the big screen and every phone.</Pop>
            <ThemeSwatches theme={theme} setTheme={setTheme} />
            <div className="landing-actions">
              {finalAction}
              <Button className="btn-big" icon={RotateCcw} onClick={replayIntro}>
                Replay the intro
              </Button>
            </div>
          </div>
        </div>
      </section>

      {introPlaying && caption && (
        <PopTitle as="p" key={caption} id="intro-caption">
          {caption}
        </PopTitle>
      )}
      {introPlaying && (
        <div className="landing-skip">
          <SoundButton isOn={isLoud} onChange={setLoud} />
          <button type="button" onClick={skipIntro}>
            Skip intro
          </button>
        </div>
      )}
    </main>
  );
}
