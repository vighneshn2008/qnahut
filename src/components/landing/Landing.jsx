import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, Smartphone, Upload } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import { importQuizPackage, setPendingImportedQuiz } from '../../utils/quizPackage.js';
import { applyPreset } from '../../utils/theme.js';
import { THEME_PRESETS } from '../../data/defaultTheme.js';
import Button from '../common/Button.jsx';
import StudioStage from './StudioStage.jsx';

const INTRO_KEY = 'qnahut:intro-seen';
const BOARD_SECTION = 2;

const QUESTION_TYPES = [
  ['Text', 'Type it and go.'],
  ['Pictures', 'Fit them in or fill the whole projector.'],
  ['Video', 'Clips play on the big screen.'],
  ['Rounds and slides', 'Titles, info slides and tiebreakers in between.'],
];

function wantsIntro() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return !window.sessionStorage.getItem(INTRO_KEY);
  } catch {
    return false;
  }
}

export default function Landing() {
  const { loadDemo } = useQuiz();
  const { theme, setTheme } = useTheme();
  const { setView } = useNavigation();
  const pageRef = useRef(null);
  const studioRef = useRef(null);
  const packageInputRef = useRef(null);
  const [importError, setImportError] = useState('');
  const [introPlaying, setIntroPlaying] = useState(wantsIntro);
  const [slide, setSlide] = useState(0);
  const introRef = useRef(introPlaying);
  introRef.current = introPlaying;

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
        studio.playIntro({ onPress: endIntro });
      } else {
        studio.playRound();
      }
      // Picks up where the page is, if it was already scrolled.
      window.dispatchEvent(new Event('scroll'));
    },
    [endIntro],
  );

  // The page must never stay hidden, even if the 3D is slow or paused.
  useEffect(() => {
    if (!introPlaying) return undefined;
    const timeout = window.setTimeout(endIntro, 16000);
    function handleKey(event) {
      if (event.key === 'Escape') skipIntro();
    }
    function skipIntro() {
      studioRef.current?.skipIntro();
      endIntro();
    }
    window.addEventListener('keydown', handleKey);
    document.documentElement.classList.add('intro-playing');
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('keydown', handleKey);
      document.documentElement.classList.remove('intro-playing');
    };
  }, [introPlaying, endIntro]);

  // Scrolling flies the camera from one part of the set to the next. It waits
  // at each part for as long as that section's copy stays pinned.
  useEffect(() => {
    function handleScroll() {
      const height = window.innerHeight;
      const sections = [...pageRef.current.querySelectorAll('[data-set]')].map((section) => {
        const box = section.getBoundingClientRect();
        return { start: box.top, end: box.bottom - height };
      });
      let position = sections.length - 1;
      for (let i = 0; i < sections.length; i += 1) {
        const { start, end } = sections[i];
        if (start > 0) {
          const from = sections[i - 1]?.end ?? 0;
          position = i === 0 ? 0 : i - start / (start - from || 1);
          break;
        }
        if (end >= 0) {
          position = i;
          break;
        }
      }
      const board = sections[BOARD_SECTION];
      const through = -board.start / Math.max(1, board.end - board.start);
      const last = QUESTION_TYPES.length - 1;
      const nextSlide = Math.min(last, Math.max(0, Math.floor(through * QUESTION_TYPES.length)));
      setSlide(nextSlide);
      studioRef.current?.setSlide(nextSlide);
      studioRef.current?.setScroll(position);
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
    setIntroPlaying(true);
    studioRef.current.playIntro({ onPress: endIntro });
  }

  function skipIntro() {
    studioRef.current?.skipIntro();
    endIntro();
  }

  async function handleTryDemo() {
    try {
      await loadDemo();
      setView(VIEWS.HOST);
    } catch (error) {
      setImportError(error.message);
    }
  }

  async function handleImport(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const { quiz, theme: importedTheme } = await importQuizPackage(file);
      // Packages carry no password; the wizard asks for a new one.
      const hydratedQuiz = { ...quiz, theme: importedTheme || quiz.theme };
      setPendingImportedQuiz(hydratedQuiz);
      try {
        sessionStorage.setItem('qnahut:import-draft', JSON.stringify(hydratedQuiz));
      } catch {
        // Large media packages stay in the in-memory handoff instead.
      }
      if (importedTheme) setTheme(importedTheme);
      setImportError('');
      setView(VIEWS.WIZARD);
    } catch (error) {
      setImportError(error.message);
    }
  }

  const createQuiz = () => setView(VIEWS.WIZARD);

  return (
    <main ref={pageRef} className={`landing ${introPlaying ? 'is-intro' : ''}`}>
      <StudioStage onReady={handleStudio} />

      <section className="landing-set landing-hero" data-set>
        <div className="landing-view">
          <div className="landing-copy">
            <h1>Your quiz night deserves a studio</h1>
            <p>
              Questions on the projector, a buzzer on every phone, scores the moment you give them.
              All on your own Wi-Fi, with no accounts and no internet.
            </p>
            <div className="landing-actions">
              <Button variant="primary" className="btn-big" onClick={createQuiz}>
                Create a quiz <ArrowRight size={20} aria-hidden="true" />
              </Button>
              <Button className="btn-big" onClick={handleTryDemo}>
                Try the demo
              </Button>
            </div>
            <div className="landing-links">
              <button type="button" onClick={() => setView(VIEWS.JOIN)}>
                <Smartphone size={17} aria-hidden="true" /> Join with a code
              </button>
              <button type="button" onClick={() => packageInputRef.current?.click()}>
                <Upload size={17} aria-hidden="true" /> Import a quiz
              </button>
            </div>
            <input
              ref={packageInputRef}
              type="file"
              accept=".zip,.qnahutpkg.zip,.json,application/zip,application/json"
              onChange={handleImport}
              hidden
            />
            {importError && (
              <p role="alert" className="landing-error">
                {importError}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="landing-set landing-set-right" data-set>
        <div className="landing-view">
          <div className="landing-copy">
            <h2>First press wins</h2>
            <p>
              Teams scan a code and their phones become buzzers. Your computer decides the order, so
              a wrong clock on somebody&apos;s phone never steals a round.
            </p>
          </div>
        </div>
      </section>

      <section className="landing-set landing-set-long" data-set>
        <div className="landing-view">
          <div className="landing-copy">
            <h2>Put anything on the board</h2>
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
            <h2>You are the quiz master</h2>
            <p>
              Start the timer, show the answer, move on and give points from one desk. Prefer to
              walk around? Your phone works as a remote, locked with your password.
            </p>
          </div>
        </div>
      </section>

      <section className="landing-set" data-set>
        <div className="landing-view">
          <div className="landing-copy">
            <h2>Scores land while they cheer</h2>
            <p>
              One tap gives the points and the leaderboard moves. Negative marking, partial credit
              and undo are built in.
            </p>
          </div>
        </div>
      </section>

      <section className="landing-set landing-finale" data-set>
        <div className="landing-view">
          <div className="landing-copy">
            <h2>Dress the studio</h2>
            <p>
              Pick a look and watch the set change. Your quiz, projector and phones all wear it.
            </p>
            <div className="landing-swatches" role="group" aria-label="Studio looks">
              {THEME_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  aria-pressed={theme.name === preset.name}
                  onClick={() => setTheme(applyPreset(theme, preset))}
                  style={{
                    '--swatch-ground': preset.colors.bgRaised,
                    '--swatch-a': preset.colors.accentPrimary,
                    '--swatch-b': preset.colors.accentSecondary,
                  }}
                >
                  <span aria-hidden="true" />
                  {preset.name}
                </button>
              ))}
            </div>
            <div className="landing-actions">
              <Button variant="primary" className="btn-big" onClick={createQuiz}>
                Create a quiz <ArrowRight size={20} aria-hidden="true" />
              </Button>
              <Button className="btn-big" icon={RotateCcw} onClick={replayIntro}>
                Replay the intro
              </Button>
            </div>
          </div>
        </div>
      </section>

      {introPlaying && (
        <button type="button" className="landing-skip" onClick={skipIntro}>
          Skip intro
        </button>
      )}
    </main>
  );
}
