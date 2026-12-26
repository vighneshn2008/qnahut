import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Image as ImageIcon, Maximize2, Minimize2, Video, X } from 'lucide-react';
import { hasPounced, isPouncing, modesOf } from '../../../server/buzzer.js';
import { canPickTables, teamsByTable } from '../../../server/tables.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useDeskKeys } from '../../hooks/useHostShortcuts.js';
import { bare, useJoinCode } from '../../hooks/useJoinCode.js';
import { usesFrame } from '../../live/frameDocument.js';
import { answersOf, currentPoints, liveOf } from '../../state/live.js';
import { wasPassedOn } from '../../state/passing.js';
import { questionDuration, timerSecondsLeft } from '../../state/quizReducer.js';
import { formatTime, ordinal, signed } from '../../utils/format.js';
import { serverNow } from '../../utils/sync.js';
import { playSound, wakeSound } from '../../utils/sound.js';
import Backdrop from '../common/Backdrop.jsx';
import BigWords from '../common/BigWords.jsx';
import { BrandMark, PoweredBy } from '../common/Brand.jsx';
import Confetti from '../common/Confetti.jsx';
import HtmlBlock from '../common/HtmlBlock.jsx';
import QuizEnded from '../common/QuizEnded.jsx';
import LiveFrame from '../common/LiveFrame.jsx';
import TeamStage from '../stage/TeamStage.jsx';
import { PILLAR_GROWS, pillarStarts, ROUND_LANDS } from '../stage/timing.js';
import { webVideo } from '../../utils/webVideo.js';
import { WebVideoPlayer } from '../common/WebVideo.jsx';
import TablesView from './TablesView.jsx';
import { useBuzzMoment, useOfflineNotice, useVerdict } from './useMoments.js';

/**
 * The big screen. The 3D set with every team is always there; each view writes on
 * the set's glowing board or beside a close-up, and tells the set what to do.
 */

/** The running 3D set, or null until it runs and on a screen without 3D. */
const StageContext = createContext(null);

const INTRO_MS = 3600;
/** A team with an About text stays longer, so the room can read it. */
const introMs = (team) => INTRO_MS + (team.about ? 1500 + team.about.length * 45 : 0);
const MEDIA_TYPES = ['image', 'video', 'image-only', 'video-only'];
const isVideo = (question) => question.type === 'video' || question.type === 'video-only';
const timerSeconds = (timer) => timerSecondsLeft(timer, serverNow());

/** Which view to show, after the rules that change it by themselves. */
function resolveView(quiz) {
  const view = quiz.projectorView || 'question';
  if (view !== 'question') return view;
  const question = quiz.questions[quiz.currentQuestionIndex];
  if (!question) return 'lobby';
  if (question.isSlide) return 'slide';
  // "Reveal answer when timer ends" only changes the display, not the quiz.
  const timeUp = !isPouncing(quiz) && quiz.timer && timerSeconds(quiz.timer) === 0;
  return question.showAnswer === 'on-timer-end' && timeUp ? 'answer' : 'question';
}

/** Where a screen without 3D lists the teams and their scores. */
const WITH_TEAMS = ['question', 'slide', 'answer', 'timer', 'lobby'];

const SET_FOR_VIEW = {
  lobby: 'lobby',
  intro: 'intro',
  leaderboard: 'scores',
  winners: 'ceremony',
};

export default function Projector() {
  const { quiz, ended } = useQuiz();
  useEffect(() => wakeSound(true), []);
  useDeskKeys();

  if (quiz && !ended) return <Show quiz={quiz} />;
  return (
    <div className="show show-plain">
      <BrandMark />
      {ended ? (
        <QuizEnded until={ended} isScreen />
      ) : (
        <p className="show-waiting">Waiting for the host…</p>
      )}
    </div>
  );
}

function Show({ quiz }) {
  const { theme } = useTheme();
  const [stage, setStage] = useState(undefined);
  const [introId, setIntroId] = useState(null);
  const heldRef = useRef(null);
  const announced = useBuzzMoment(quiz);
  const verdict = useVerdict(quiz, stage);
  const offlineTeam = useOfflineNotice(quiz);

  const view = resolveView(quiz);
  const isPlaying = view === 'question' || view === 'timer';
  const question = quiz.questions[quiz.currentQuestionIndex];
  const framed = view === 'question' || view === 'answer' ? usesFrame(question) : false;
  // Some HTML questions reveal the answer on their own board.
  const drawsAnswer = framed && view === 'answer' && liveOf(quiz).showsAnswer;

  // One team up close: the one that was right, or the one that has just buzzed.
  const winner =
    verdict?.kind === 'right' && verdict.isAlone && (isPlaying || view === 'buzzer')
      ? quiz.teams.find((team) => team.id === verdict.teamId)
      : null;
  const closeUp = winner || (isPlaying ? announced : null);
  usePausedVideo(heldRef, Boolean(closeUp));

  const isBoard = view === 'question' || view === 'slide' || drawsAnswer;
  const fillsScreen =
    isBoard &&
    !closeUp &&
    (question.type === 'image-slide' ||
      (question.fullscreenMedia && !isHidden(quiz, question) && question.type !== 'text'));
  const isRound = view === 'slide' && question.type === 'round-header';
  const hasMedia = view === 'question' && MEDIA_TYPES.includes(question.type);
  // A question can have the whole screen, without the teams at their tables.
  const standsAlone =
    ['question', 'answer', 'timer'].includes(view) && modesOf(quiz).projectorTeams === false;
  // How much of the screen is for the tables.
  let share = hasMedia || question?.type === 'html' ? 0.31 : 0.42;
  if (view === 'lobby') share = 0.44;
  if (standsAlone) share = 0.07;

  const firstBuzz = isPouncing(quiz) ? null : quiz.buzzer?.order[0]?.teamId;
  let focusId = null;
  if (view === 'intro') focusId = introId;
  else if (closeUp) focusId = closeUp.id;
  else if (view === 'buzzer') focusId = firstBuzz || null;

  const hideScore = !modesOf(quiz).projectorLeaderboard && view !== 'leaderboard';
  const order = quiz.buzzer?.order;
  const isPassedOn = wasPassedOn(quiz);
  // After the intros the teams get their tables.
  const tables = view === 'intro' ? quiz.tables : null;
  const teams = useMemo(() => {
    const buzzed = new Set((order || []).map((entry) => entry.teamId));
    const looks = new Map(quiz.teams.map((team, i) => [team.id, team.look ?? i]));
    return teamsByTable({ teams: quiz.teams, tables }).map((team) => ({
      ...team,
      look: looks.get(team.id),
      hasTable: Boolean(tables && Object.hasOwn(tables.picks, team.id)),
      hideScore,
      buzzed: buzzed.has(team.id),
      isPassedOn,
    }));
  }, [quiz.teams, tables, order, isPassedOn, hideScore]);

  const no3d = stage === null;
  let content;
  if (view === 'question' || drawsAnswer) {
    content = (
      <QuestionView key={question.id} quiz={quiz} question={question} revealed={drawsAnswer} />
    );
  } else {
    switch (view) {
      case 'lobby':
        content = <LobbyView quiz={quiz} />;
        break;
      case 'intro':
        content = tables ? (
          <TablesView quiz={quiz} stage={stage} Board={Board} />
        ) : (
          <IntroView quiz={quiz} teamId={introId} onTeam={setIntroId} />
        );
        break;
      case 'timer':
        content = <TimerView quiz={quiz} />;
        break;
      case 'buzzer':
        content = <BuzzerView quiz={quiz} />;
        break;
      case 'leaderboard':
        content = <ScoresView quiz={quiz} plain={no3d} />;
        break;
      case 'winners':
        content = <WinnersView quiz={quiz} stage={stage} />;
        break;
      case 'answers':
        content = <TeamAnswersView quiz={quiz} />;
        break;
      case 'answer':
        content = <AnswerView quiz={quiz} />;
        break;
      default:
        content = <SlideView key={question.id} quiz={quiz} question={question} />;
    }
  }

  let scene = SET_FOR_VIEW[view] || 'play';
  if (isRound) scene = 'round';
  else if (tables) scene = 'tables';

  return (
    <div
      data-view={view}
      className={`show ${fillsScreen ? 'show-filled' : ''} ${standsAlone ? 'show-alone' : ''} ${no3d ? 'show-no3d' : ''} ${stage ? 'show-3d' : ''}`}
      style={{ '--share': share }}
    >
      {no3d && !theme.backgroundImage && <Backdrop />}
      <div className="show-shade" aria-hidden="true" />
      <TeamStage
        teams={teams}
        view={scene}
        act={isRound ? question.id : ''}
        opening={isRound ? roundsSoFar(quiz) - 1 : 0}
        share={share}
        tables={!standsAlone}
        focusId={focusId}
        paused={fillsScreen}
        onStage={setStage}
      />
      {!fillsScreen && (
        <header className="show-header">
          {quiz.logoDataUrl && <img src={quiz.logoDataUrl} alt="" />}
          <strong>{quiz.name}</strong>
        </header>
      )}
      <StageContext.Provider value={stage || null}>
        {/* It stays in place behind a close-up, so its animations and sound don't start over. */}
        <div ref={heldRef} className={closeUp ? 'show-behind' : undefined}>
          {content}
        </div>
      </StageContext.Provider>
      {closeUp && !winner && <BuzzMoment team={closeUp} isPassedOn={isPassedOn} />}
      {winner && (
        <RightMoment
          team={winner}
          points={hideScore ? 0 : verdict.delta}
          isPartly={verdict.isPartly}
        />
      )}
      {verdict?.kind === 'wrong' && !verdict.isQuick && <WrongStamp key={verdict.id} />}
      {no3d && !fillsScreen && !standsAlone && WITH_TEAMS.includes(view) && (
        <ul className="show-strip">
          {quiz.teams.map((team) => (
            <li key={team.id}>
              {team.name} {!hideScore && <strong>{team.score}</strong>}
            </li>
          ))}
        </ul>
      )}
      {offlineTeam && (
        <div role="status" className="projector-offline show-offline">
          <span className="projector-offline__dot" aria-hidden="true" />
          {offlineTeam} went offline
        </div>
      )}
      <footer className="show-corner">
        {!fillsScreen && <PoweredBy />}
        <WindowButtons />
      </footer>
    </div>
  );
}

/* ---- Moments ---- */

/** Videos wait while something else takes over the screen, and then play on. */
function usePausedVideo(ref, isPaused) {
  useEffect(() => {
    if (!isPaused) return undefined;
    const videos = [...ref.current.querySelectorAll('video')].filter((video) => !video.paused);
    videos.forEach((video) => video.pause());
    return () =>
      videos.filter((video) => video.isConnected).forEach((video) => video.play().catch(() => {}));
  }, [ref, isPaused]);
}

function BuzzMoment({ team, isPassedOn }) {
  return (
    <div className="show-caption show-caption-buzz" role="status" aria-live="assertive">
      <span className="show-tag">{isPassedOn ? 'Passed to' : 'Buzzed first'}</span>
      <TeamName name={team.name} photo={team.photo} />
    </div>
  );
}

function TeamName({ name, photo }) {
  return (
    <>
      {photo && <img className="show-photo" src={photo} alt="" />}
      <BigWords className={`show-name ${name.length > 12 ? 'is-long' : ''}`} text={name} />
    </>
  );
}

function RightMoment({ team, points, isPartly }) {
  return (
    <div className="show-caption show-caption-right" role="status" aria-live="assertive">
      <span className="show-tag">{team.name}</span>
      <BigWords className="show-name" text={isPartly ? 'Partly right!' : 'Correct!'} />
      {points > 0 && <strong className="show-gain">{signed(points)}</strong>}
    </div>
  );
}

function WrongStamp() {
  return (
    <div className="show-stamp" role="status">
      <span className="only-aloud">Wrong</span>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="M20 20 80 80M80 20 20 80" />
      </svg>
    </div>
  );
}

/** Plays a sound whenever there are more of something than a moment ago. */
function useSoundForMore(name, count) {
  const beforeRef = useRef(count);
  useEffect(() => {
    if (count > beforeRef.current) playSound(name, count);
    beforeRef.current = count;
  }, [name, count]);
}

/* ---- Views ---- */

/**
 * What a view is written on. With 3D it is only the place: the set lights up its big
 * screen exactly behind it. Without, it is drawn as a plain board.
 */
function Board({ tone = 'question', className = '', entrance = 'question-enter', children }) {
  const stage = useContext(StageContext);
  const ref = useRef(null);

  useLayoutEffect(() => {
    stage?.setBoard(ref.current, tone);
  }, [stage, tone]);
  useLayoutEffect(() => () => stage?.setBoard(null), [stage]);

  return (
    <section
      ref={ref}
      className={`show-board ${entrance} ${tone === 'answer' ? 'show-board-answer' : ''} ${className}`}
    >
      {children}
      <BrandMark className="show-mark" />
    </section>
  );
}

function isHidden(quiz, question) {
  const afterBuzz =
    modesOf(quiz).hideQuestionAfterBuzz === true &&
    quiz.buzzer?.order.length > 0 &&
    quiz.projectorQuestionRevealed !== true;
  if (afterBuzz) return 'buzz';
  if (question.hideAfterTimer === true && !isPouncing(quiz) && timerSeconds(quiz.timer) === 0)
    return 'time';
  return '';
}

/** Bigger type for short questions, smaller for long ones. */
function textSize(text = '') {
  if (text.length < 45) return 'is-short';
  if (text.length < 110) return 'is-medium';
  return text.length < 220 ? 'is-long' : 'is-longest';
}

function LobbyView({ quiz }) {
  const { origin, name, qr } = useJoinCode(quiz.id);
  const number = `${bare(origin)}/join`;
  const joined = quiz.teams.filter((team) => team.connected).length;
  useSoundForMore('join', joined);
  return (
    <Board className="show-lobby">
      {qr && <img className="show-qr" src={qr} alt="Scan to join this quiz" />}
      <div>
        <h1>Scan to join</h1>
        <p>Then type your team code.</p>
        <p className="show-link">{name ? `${name}/join` : number}</p>
        {name && <p className="show-link-number">or {number}</p>}
        <p className="show-count" role="status">
          <strong key={joined}>{joined}</strong> of {quiz.teams.length} in their seats
        </p>
      </div>
    </Board>
  );
}

function IntroView({ quiz, teamId, onTeam }) {
  const { introsDone } = useQuiz();
  const stage = useContext(StageContext);
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const visitsRef = useRef(quiz.teams.map((team) => ({ id: team.id, ms: introMs(team) })));
  const [done, setDone] = useState(false);
  // The teams that are here pick their tables next, so the show isn't over yet.
  const goesOn = canPickTables(
    quiz,
    quiz.teams.filter((team) => team.connected).map((team) => team.id),
  );
  const goesOnRef = useRef(goesOn);
  goesOnRef.current = goesOn;

  // One visit per team, then the whole line-up.
  useEffect(() => {
    const timeouts = [];
    const at = (ms, action) => timeouts.push(window.setTimeout(action, ms));
    let hush = playSound('welcome');
    let time = 2300;
    visitsRef.current.forEach(({ id, ms }, i) => {
      at(time, () => {
        onTeam(id);
        hush = playSound('hello', i);
      });
      time += ms;
    });
    at(time, () => {
      onTeam(null);
      setDone(true);
      introsDone();
      if (goesOnRef.current) return;
      hush = playSound('salute');
      // On the last chord.
      at(340, () => stageRef.current?.salute());
    });
    return () => {
      timeouts.forEach((timeout) => window.clearTimeout(timeout));
      hush();
      onTeam(null);
    };
  }, [introsDone, onTeam]);

  const team = quiz.teams.find((candidate) => candidate.id === teamId);
  if (!team) {
    const next = goesOn ? 'Find your tables' : 'Let’s play!';
    const text = done ? next : 'Meet the teams';
    return (
      <div className="show-title" key={done ? 'done' : 'start'}>
        <BigWords as="h1" text={text} />
      </div>
    );
  }
  return (
    <div
      className={`show-caption show-caption-intro ${team.about ? 'has-about' : ''}`}
      key={team.id}
    >
      <p className="show-presents">
        <BrandMark /> presents
      </p>
      <TeamName name={team.name} photo={team.photo} />
      {team.about && (
        <p className={`show-about ${team.about.length > 220 ? 'is-long' : ''}`}>{team.about}</p>
      )}
    </div>
  );
}

const roundsIn = (slides) => slides.filter(({ type }) => type === 'round-header').length;
const roundsSoFar = ({ questions, currentQuestionIndex: index }) =>
  roundsIn(questions.slice(0, index + 1));

/** Which round this is, or 0 if its name says so already or there is only one. */
function roundNumber(quiz) {
  const { text } = quiz.questions[quiz.currentQuestionIndex];
  if (/\bround\b/i.test(text) || roundsIn(quiz.questions) < 2) return 0;
  return roundsSoFar(quiz);
}

function SlideView({ quiz, question }) {
  const stage = useContext(StageContext);
  const isRound = question.type === 'round-header';
  // The page has a new view for every slide, so this is once for each.
  useEffect(
    () =>
      isRound
        ? playSound('round', (roundsSoFar(quiz) - 1) % 2, stage?.moves ? ROUND_LANDS : 0)
        : playSound('question'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  if (question.type === 'image-slide') return <Media question={question} filled />;
  if (!isRound) {
    return (
      <Board className="show-card">
        <h1 className={textSize(question.text)}>{question.text}</h1>
        {question.body && <p>{question.body}</p>}
      </Board>
    );
  }
  // A round opens with a moment of its own, see `openRound` on the stage.
  const number = roundNumber(quiz);
  return (
    <Board className="show-card show-round" entrance="">
      {number > 0 && <span className="show-tag">Round {number}</span>}
      <BigWords as="h1" className={textSize(question.text)} text={question.text} />
      {question.body && <p>{question.body}</p>}
    </Board>
  );
}

function QuestionView({ quiz, question, revealed = false }) {
  useEffect(() => playSound(revealed ? 'answer' : 'question'), [revealed]);
  const hidden = revealed ? '' : isHidden(quiz, question);
  const framed = usesFrame(question);
  const frame = framed && <LiveFrame question={question} role="screen" revealed={revealed} />;
  const isHtml = question.type === 'html';
  const hasMedia = MEDIA_TYPES.includes(question.type);

  if (!hidden && question.fullscreenMedia) {
    if (framed) return <div className="show-frame-filled question-enter">{frame}</div>;
    if (isHtml) {
      return (
        <HtmlBlock
          html={question.htmlContent}
          className="question-enter projector-fullscreen-content show-html"
        />
      );
    }
    if (hasMedia) {
      return (
        <>
          <Media question={question} filled />
          <PounceList quiz={quiz} />
        </>
      );
    }
  }

  const number = quiz.questions
    .slice(0, quiz.currentQuestionIndex + 1)
    .filter((item) => !item.isSlide).length;
  const winner = quiz.teams.find((team) => team.id === quiz.buzzer?.order[0]?.teamId);
  const showsText = Boolean(question.text) && !isHtml && !question.type.endsWith('-only');
  const points = currentPoints(quiz);

  return (
    <Board tone={revealed ? 'answer' : 'question'}>
      <div className="show-board-top">
        <span className="show-tag">
          {question.tiebreaker ? 'Tiebreaker' : `Question ${number}`}
          {question.roundName && <small>{question.roundName}</small>}
        </span>
        {(liveOf(quiz).points || (quiz.passed && points.right !== question.pointsCorrect)) && (
          <span key={points.right} className="show-worth">
            {points.right} points
          </span>
        )}
        {modesOf(quiz).projectorTimer !== false && <Clock quiz={quiz} />}
      </div>
      {hidden ? (
        <div className="show-board-body">
          <h1 className="is-short">
            {hidden === 'buzz' ? `${winner?.name || 'A team'} buzzed` : 'Time’s up'}
          </h1>
        </div>
      ) : (
        <div className={`show-board-body ${hasMedia && showsText ? 'is-split' : ''}`}>
          {frame}
          {isHtml && !framed && <HtmlBlock html={question.htmlContent} className="show-html" />}
          {showsText && <h1 className={textSize(question.text)}>{question.text}</h1>}
          {hasMedia && <Media question={question} />}
        </div>
      )}
      <PounceList quiz={quiz} />
    </Board>
  );
}

/** Who has pounced, as it happens, and never what they typed. */
function PounceList({ quiz }) {
  const pouncing = isPouncing(quiz);
  const names = pouncing
    ? quiz.buzzer.order.map(({ teamId }) => quiz.teams.find(({ id }) => id === teamId)?.name)
    : quiz.teams.filter(({ id }) => hasPounced(quiz, id)).map(({ name }) => name);
  useSoundForMore('pounce', pouncing ? names.length : 0);
  if (!pouncing && names.length === 0) return null;
  return (
    <div className="show-pounce" role="status">
      <strong>{pouncing ? 'Pounce now' : 'Pounced'}</strong>
      {names.filter(Boolean).map((name) => (
        <span key={name}>{name}</span>
      ))}
    </div>
  );
}

function Clock({ quiz, big = false }) {
  const left = timerSeconds(quiz.timer);
  const part = Math.min(1, left / questionDuration(quiz));
  const stage = useContext(StageContext);
  // The edge of the big screen burns down with the clock, and is whole without one.
  useEffect(() => stage?.setClock(part), [stage, part]);
  useEffect(() => () => stage?.setClock(1), [stage]);
  const radius = 44;
  const length = 2 * Math.PI * radius;
  return (
    <div className={`show-clock ${big ? 'is-big' : ''}`} role="timer">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} />
        <circle
          cx="50"
          cy="50"
          r={radius}
          strokeDasharray={length}
          strokeDashoffset={length * (1 - part)}
        />
      </svg>
      <span>{left < 60 ? left : formatTime(left)}</span>
    </div>
  );
}

function TimerView({ quiz }) {
  return (
    <Board className="show-timer">
      <Clock quiz={quiz} big />
    </Board>
  );
}

function AnswerView({ quiz }) {
  const question = quiz.questions[quiz.currentQuestionIndex];
  const answer = question?.answer || 'No answer entered';
  useEffect(() => playSound('answer'), []);
  return (
    <Board tone="answer">
      <div className="show-board-body">
        {question?.text && <p className="show-asked">{question.text}</p>}
        <h1 className={textSize(answer)}>{answer}</h1>
      </div>
    </Board>
  );
}

function Media({ question, filled = false }) {
  const { mediaData: src, mediaLabel: label, imageFit: fit = 'contain' } = question;
  const className = filled ? 'show-media-filled question-enter' : 'show-media';
  if (!src) {
    const Icon = isVideo(question) ? Video : ImageIcon;
    return (
      <div className={`${className} show-media-empty`}>
        <Icon size={40} aria-hidden="true" />
        <span>{label || 'No picture added yet'}</span>
      </div>
    );
  }
  const onTheWeb = isVideo(question) && webVideo(src);
  if (onTheWeb) return <WebVideoPlayer video={onTheWeb} className={`${className} is-web-video`} />;
  return isVideo(question) ? (
    <video className={className} src={src} controls autoPlay style={{ objectFit: fit }} />
  ) : (
    <img className={className} src={src} alt={label || ''} style={{ objectFit: fit }} />
  );
}

function BuzzerView({ quiz }) {
  const { order } = quiz.buzzer || { order: [] };
  if (isPouncing(quiz)) {
    return (
      <Board className="show-card">
        <h1>Pounce now</h1>
        <PounceList quiz={quiz} />
      </Board>
    );
  }
  if (order.length === 0) {
    return (
      <Board className="show-card">
        <h1>Fingers on buzzers</h1>
      </Board>
    );
  }
  const teamById = Object.fromEntries(quiz.teams.map((team) => [team.id, team]));
  const [first, ...rest] = order;
  const winner = teamById[first.teamId];
  return (
    <div className="show-caption show-caption-buzz" key={first.teamId}>
      <span className="show-tag">{wasPassedOn(quiz) ? 'Passed to' : 'Buzzed first'}</span>
      <TeamName name={winner?.name || 'Team'} photo={winner?.photo} />
      {rest.length > 0 && (
        <ol className="show-order">
          {rest.slice(0, 5).map((entry, i) => (
            <li key={entry.teamId}>
              <span>{ordinal(i + 2)}</span>
              <strong>{teamById[entry.teamId]?.name}</strong>
              <span>+{((entry.time - first.time) / 1000).toFixed(2)} s</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function TeamAnswersView({ quiz }) {
  const answers = answersOf(quiz);
  const answered = quiz.teams.filter((team) => answers[team.id] !== undefined);
  return (
    <Board>
      <div className="show-board-top">
        <span className="show-tag">Team answers</span>
      </div>
      {answered.length === 0 ? (
        <div className="show-board-body">
          <h1 className="is-short">No answers yet</h1>
        </div>
      ) : (
        <ul className="show-answers">
          {answered.map((team) => (
            <li key={team.id}>
              <span>{team.name}</span>
              <strong>{isPouncing(quiz) ? 'Locked in' : answers[team.id]}</strong>
            </li>
          ))}
        </ul>
      )}
    </Board>
  );
}

const byScore = (teams) => [...teams].sort((a, b) => b.score - a.score);
const placeOf = (team, teams) => 1 + teams.filter((other) => other.score > team.score).length;

/** Who is in front, or '' while nobody is. */
function leadText(teams) {
  const [first, ...others] = byScore(teams);
  if (!first || others.every((team) => team.score === first.score)) return '';
  return others[0].score === first.score ? 'It’s a tie at the top!' : `${first.name} in the lead!`;
}

function ScoresView({ quiz, plain }) {
  const { teams } = quiz;
  const count = teams.length;
  const [isUp, setIsUp] = useState(false);
  const hasLead = leadText(teams) !== '';
  const hasLeadRef = useRef(hasLead);
  hasLeadRef.current = hasLead;

  // The title waits for the last pillar, the one of the best team.
  useEffect(() => {
    const starts = Array.from({ length: count }, (_, i) => pillarStarts(count - 1 - i, count));
    const hush = hasLeadRef.current
      ? playSound('scores', starts, PILLAR_GROWS)
      : playSound('question');
    const timeout = window.setTimeout(() => setIsUp(true), (starts.at(-1) + PILLAR_GROWS) * 1000);
    return () => {
      window.clearTimeout(timeout);
      hush();
    };
  }, [count]);

  const text = (isUp && leadText(teams)) || 'Scores';
  return (
    <div className="show-title show-title-top">
      <BigWords key={text} as="h1" text={text} />
      {plain && (
        <ol className="show-table">
          {byScore(teams).map((team) => (
            <li key={team.id}>
              <span>{ordinal(placeOf(team, teams))}</span>
              <strong>{team.name}</strong>
              <span>{team.score}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Third, second, then the winner, each after its own drum roll. */
function WinnersView({ quiz, stage }) {
  // The result as it stood when the ceremony began.
  const [podium] = useState(() =>
    byScore(quiz.teams)
      .slice(0, 3)
      .map((team) => ({ ...team, place: placeOf(team, quiz.teams) })),
  );
  // The place on the podium that is up, and the one that the drums roll for.
  const [shown, setShown] = useState(null);
  const [next, setNext] = useState(podium.length);
  const ready = stage !== undefined;

  useEffect(() => {
    if (!ready) return undefined;
    const timeouts = [];
    const at = (ms, action) => timeouts.push(window.setTimeout(action, ms));
    let hush = playSound('question');
    let time = 1400;
    for (let slot = podium.length; slot >= 1; slot -= 1) {
      const roll = slot === 1 ? 3.4 : 1.7;
      at(time, () => {
        setNext(slot);
        hush = playSound('drums', roll);
      });
      time += roll * 1000;
      at(time, () => {
        setNext(null);
        setShown(slot);
        stage?.reveal(slot);
        hush = playSound('place', slot);
      });
      time += 3600;
    }
    return () => {
      timeouts.forEach((timeout) => window.clearTimeout(timeout));
      hush();
    };
  }, [ready, podium, stage]);

  const current = next ? null : podium[shown - 1];
  const hasTie = podium[1]?.place === 1;
  return (
    <>
      {!stage && shown === 1 && <Confetti triggerKey={1} duration={6000} />}
      <div
        className={`show-winner ${current?.place === 1 ? 'is-first' : ''}`}
        key={next ? `next-${next}` : shown}
        role="status"
      >
        {current ? (
          <>
            <span className="show-tag">
              {current.place === 1 ? 'Winner' : `${ordinal(current.place)} place`}
              <small>{current.score} points</small>
            </span>
            <BigWords
              className={`show-name ${current.name.length > 12 ? 'is-long' : ''}`}
              text={current.name}
            />
          </>
        ) : (
          <BigWords className="show-name" text={waitText(podium[next - 1]?.place, hasTie)} />
        )}
      </div>
    </>
  );
}

const waitText = (place, hasTie) => {
  if (place > 1) return `In ${ordinal(place)} place…`;
  return hasTie ? 'And the winners are…' : 'And the winner is…';
};

/* ---- Window ---- */

// So long after it last moved, the mouse pointer leaves the big screen.
const MOUSE_RESTS = 2500;

/** These are there while the mouse moves. The branding makes room for them. */
function WindowButtons() {
  const [full, setFull] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const show = ref.current.closest('.show');
    let place = '';
    let timer;
    function handleMove({ clientX, clientY }) {
      // The browser also reports a mouse that stands still while the page moves under it.
      if (place === `${clientX},${clientY}`) return;
      place = `${clientX},${clientY}`;
      show.setAttribute('data-mouse', '');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => show.removeAttribute('data-mouse'), MOUSE_RESTS);
    }
    window.addEventListener('pointermove', handleMove);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const update = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  function toggle() {
    const change = document.fullscreenElement
      ? document.exitFullscreen?.()
      : document.documentElement.requestFullscreen?.();
    change?.catch(() => {});
  }

  const label = full ? 'Exit fullscreen' : 'Enter fullscreen';
  const Icon = full ? Minimize2 : Maximize2;
  return (
    <div className="show-buttons" ref={ref}>
      <button type="button" onClick={toggle} aria-label={label} title={label}>
        <Icon size={16} aria-hidden="true" />
      </button>
      {window.qnahutWindowControls && (
        <button
          type="button"
          onClick={() => window.qnahutWindowControls.close()}
          aria-label="Close window"
          title="Close window"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
