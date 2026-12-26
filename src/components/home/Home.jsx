import { useCallback, useEffect, useRef, useState } from 'react';
import { Clapperboard, Compass, FolderOpen, Play, Plus, Presentation } from 'lucide-react';
import { useConfirm } from '../../context/DialogContext.jsx';
import { useDocument } from '../../context/DocumentContext.jsx';
import { useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { coverOf } from '../../state/document.js';
import { linkForDrop } from '../../utils/files.js';
import { recents } from '../../utils/library.js';
import { restoreMedia } from '../../utils/media.js';
import * as storage from '../../utils/storage.js';
import { fetchServerInfo } from '../../utils/sync.js';
import { setTourStage, tourStage } from '../../utils/tour.js';
import Button from '../common/Button.jsx';
import PosterArt from '../common/PosterArt.jsx';
import Tour from '../common/Tour.jsx';
import StudioStage from '../landing/StudioStage.jsx';
import FromSlides from './FromSlides.jsx';
import GameShelf from './GameShelf.jsx';
import Poster from './Poster.jsx';
import UpdateNotice from './UpdateNotice.jsx';

const TOUR = [
  {
    at: '.home-hero .btn-primary',
    title: 'Make a quiz',
    text: 'Name it, add the teams and write the questions. Everything can be changed later.',
  },
  {
    at: '.home-hero .btn:not(.btn-primary)',
    title: 'Or bring one',
    text: 'Open a quiz that you saved, or let an AI turn a PowerPoint into one.',
  },
  {
    at: '.games li:nth-child(-n + 8)',
    title: 'Ready-made games',
    text: 'Crossword, blurred picture, spin the wheel: click one to start a quiz with it.',
  },
  {
    at: '[data-tour="demo"]',
    title: 'See a finished quiz',
    text: 'Open the demo, and the tour goes on at the quiz master’s desk.',
  },
];

/** Every quiz on this computer, the last one opened first. */
async function loadRecents() {
  const entries = await recents.all();
  const known = new Set(entries.map(({ id }) => id));
  // Quizzes made before there was a home page have no entry yet.
  for (const id of await storage.quizIds()) {
    if (known.has(id)) continue;
    const quiz = await storage.loadQuiz(id);
    if (!quiz?.teams || !quiz.questions) continue;
    const entry = { id, name: quiz.name, file: null, openedAt: 0, savedAt: Date.now() };
    entry.cover = coverOf(quiz);
    await recents.put(id, entry);
    entries.push(entry);
  }
  await restoreMedia(entries.map(({ cover }) => cover)).catch(() => {});
  return entries.sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));
}

export default function Home() {
  const { openNew, openRecent, openFile, openDemo, forget, error } = useDocument();
  const confirm = useConfirm();
  const { theme } = useTheme();
  const { setView } = useNavigation();
  const [quizzes, setQuizzes] = useState(null);
  const [opening, setOpening] = useState(null);
  const [dropping, setDropping] = useState(false);
  const [fromSlides, setFromSlides] = useState(false);
  const [isTouring, setIsTouring] = useState(() => tourStage() === 'home');
  const pageRef = useRef(null);
  const heroRef = useRef(null);
  const studioRef = useRef(null);

  const refresh = useCallback(
    () =>
      loadRecents()
        .catch(() => [])
        .then(setQuizzes),
    [],
  );

  useEffect(() => {
    refresh();
    // A phone that opens the bare address is there to join, not to make a quiz.
    fetchServerInfo().then((info) => info?.isHost === false && setView(VIEWS.JOIN));
  }, [refresh, setView]);

  const handleStudio = useCallback((studio) => {
    studioRef.current = studio;
    if (studio) studio.playWelcome();
    else pageRef.current?.classList.add('no-3d');
  }, []);

  // The studio rests while only the quizzes are in view.
  useEffect(() => {
    const observer = new IntersectionObserver(([hero]) => {
      if (hero.isIntersecting) studioRef.current?.start();
      else studioRef.current?.stop();
    });
    observer.observe(heroRef.current);
    return () => observer.disconnect();
  }, []);

  async function start(key, task) {
    if (opening) return;
    setOpening(key);
    await task();
    setOpening(null);
  }

  async function handleRemove(entry) {
    const text = entry.file
      ? 'Its file stays where it is.'
      : 'It has no file, so it will be gone for good.';
    const question = `Remove “${entry.name}” from this list?`;
    if (!(await confirm(question, { text, yes: 'Remove', danger: true }))) return;
    await forget(entry.id);
    refresh();
  }

  function handleDrop(event) {
    event.preventDefault();
    setDropping(false);
    const file = event.dataTransfer.files[0];
    if (file) start('file', () => linkForDrop(file).then(openFile));
  }

  /** The teams on stage are real: click one and it buzzes. */
  function handleHeroClick(event) {
    if (event.target.closest('button')) return;
    const player = studioRef.current?.playerAt(event.clientX, event.clientY) ?? -1;
    if (player >= 0) studioRef.current.buzz(player);
  }

  const isNew = quizzes?.length === 0;

  function endTour(next) {
    setTourStage(next);
    setIsTouring(false);
  }

  return (
    <main
      ref={pageRef}
      className="home"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDropping(false);
      }}
      onDrop={handleDrop}
    >
      <StudioStage theme={theme} onReady={handleStudio} />

      <section
        className="home-hero"
        ref={heroRef}
        onPointerMove={(event) =>
          studioRef.current?.setPointer(
            (event.clientX / window.innerWidth) * 2 - 1,
            (event.clientY / window.innerHeight) * 2 - 1,
          )
        }
        onClick={handleHeroClick}
      >
        <div className="home-copy">
          <h1 style={{ opacity: quizzes ? 1 : 0 }}>
            {isNew ? 'Let’s put on a quiz' : 'What’s on tonight?'}
          </h1>
          <div className="landing-actions">
            <Button
              variant="primary"
              className="btn-big"
              icon={Plus}
              iconSize={20}
              onClick={() => setView(VIEWS.WIZARD)}
            >
              New quiz
            </Button>
            <Button
              className="btn-big"
              icon={FolderOpen}
              iconSize={20}
              onClick={() => start('file', () => openFile())}
            >
              Open a file
            </Button>
            <Button
              className="btn-big"
              icon={Presentation}
              iconSize={20}
              onClick={() => setFromSlides(true)}
            >
              From PPT
            </Button>
          </div>
          <UpdateNotice />
          {error && (
            <p role="alert" className="landing-error">
              {error}
            </p>
          )}
        </div>
      </section>

      <div className="home-shelves">
        {quizzes && (
          <section aria-labelledby="home-quizzes">
            <h2 id="home-quizzes">{isNew ? 'See how it works' : 'Your quizzes'}</h2>
            <ul className="posters">
              {quizzes.map((entry) => (
                <Poster
                  key={entry.id}
                  entry={entry}
                  busy={opening === entry.id}
                  onOpen={() => start(entry.id, () => openRecent(entry))}
                  onRemove={() => handleRemove(entry)}
                />
              ))}
              <li className="poster is-demo">
                <button
                  type="button"
                  className="poster-open"
                  data-tour="demo"
                  onClick={() => start('demo', openDemo)}
                >
                  <PosterArt name="India quiz">
                    <Play size={40} fill="currentColor" />
                  </PosterArt>
                  <strong>{opening === 'demo' ? 'Opening…' : 'Try the demo'}</strong>
                  <span>A finished quiz about India</span>
                </button>
              </li>
              {isNew && (
                <li className="poster is-demo">
                  <button
                    type="button"
                    className="poster-open"
                    onClick={() => setView(VIEWS.INTRO)}
                  >
                    <PosterArt name="The intro">
                      <Clapperboard size={40} />
                    </PosterArt>
                    <strong>Watch the intro</strong>
                    <span>How a quiz night works, in 40 seconds</span>
                  </button>
                </li>
              )}
              {isNew && (
                <li className="poster is-demo">
                  <button type="button" className="poster-open" onClick={() => setIsTouring(true)}>
                    <PosterArt name="The tour">
                      <Compass size={40} />
                    </PosterArt>
                    <strong>Show me around</strong>
                    <span>What every button does</span>
                  </button>
                </li>
              )}
            </ul>
          </section>
        )}

        <GameShelf />

        {!isNew && (
          <footer className="home-foot">
            <button type="button" onClick={() => setView(VIEWS.INTRO)}>
              Watch the intro
            </button>
            <button type="button" onClick={() => setIsTouring(true)}>
              Show me around
            </button>
          </footer>
        )}
      </div>
      {fromSlides && (
        <FromSlides
          onClose={() => setFromSlides(false)}
          onOpenFile={() => {
            setFromSlides(false);
            start('file', () => openFile());
          }}
          onQuiz={(quiz) => start('slides', () => openNew(quiz))}
        />
      )}
      {dropping && <div className="home-drop">Drop to open</div>}
      {isTouring && quizzes && !fromSlides && (
        <Tour
          steps={TOUR}
          last={[
            'Open the demo',
            () => {
              endTour('desk');
              start('demo', openDemo);
            },
          ]}
          onSkip={() => endTour('')}
        />
      )}
    </main>
  );
}
