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
import { useQuiz } from '../../context/QuizContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useJoinCode } from '../../hooks/useJoinCode.js';
import { usesFrame } from '../../live/frameDocument.js';
import { answersOf, currentPoints, liveOf, soundOf } from '../../state/live.js';
import { wasPassedOn } from '../../state/passing.js';
import { questionDuration, timerSecondsLeft } from '../../state/quizReducer.js';
import { formatTime, ordinal } from '../../utils/format.js';
import { serverNow } from '../../utils/sync.js';
import {
  playBuzz,
  playCorrect,
  playDrumRoll,
  playFanfare,
  playSting,
  playWrong,
} from '../../utils/sound.js';
import { BrandMark, PoweredBy } from '../common/Brand.jsx';
import Confetti from '../common/Confetti.jsx';
import HtmlBlock from '../common/HtmlBlock.jsx';
import QuizEnded from '../common/QuizEnded.jsx';
import LiveFrame from '../common/LiveFrame.jsx';
import TeamStage from '../stage/TeamStage.jsx';
import { webVideo } from '../../utils/webVideo.js';
import { WebVideoPlayer } from '../common/WebVideo.jsx';

/**
 * The big screen. The 3D set with every team is always there; each view writes on
 * the set's glowing board or beside a close-up, and tells the set what to do.
 */

/** The running 3D set, or null until it runs and on a screen without 3D. */
const StageContext = createContext(null);

const BUZZ_MOMENT_MS = 2600;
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

const SET_FOR_VIEW = {
  lobby: 'lobby',
  intro: 'intro',
  leaderboard: 'scores',
  winners: 'ceremony',
};

export default function Projector() {
  const { quiz, ended } = useQuiz();
  if (ended) {
    return (
      <div className="show show-plain">
        <QuizEnded until={ended} />
      </div>
    );
  }
  if (!quiz) {
    return (
      <div className="show show-plain">
        <p className="show-waiting">Waiting for the host…</p>
      </div>
    );
  }
  return <Show quiz={quiz} />;
}

function Show({ quiz }) {
  const [stage, setStage] = useState(undefined);
  const [introId, setIntroId] = useState(null);
  const announced = useBuzzMoment(quiz);
  const offlineTeam = useOfflineNotice(quiz);
  useScoreSound(quiz.scoreEvents, stage);

  const view = resolveView(quiz);
  const question = quiz.questions[quiz.currentQuestionIndex];
  const framed = view === 'question' || view === 'answer' ? usesFrame(question) : false;
  // Some HTML questions reveal the answer on their own board.
  const drawsAnswer = framed && view === 'answer' && liveOf(quiz).showsAnswer;
  const isBoard = view === 'question' || view === 'slide' || drawsAnswer;
  const fillsScreen =
    isBoard &&
    (question.type === 'image-slide' ||
      (question.fullscreenMedia && !isHidden(quiz, question) && question.type !== 'text'));
  const isRound = view === 'slide' && question.type === 'round-header';
  const hasMedia = view === 'question' && MEDIA_TYPES.includes(question.type);
  const share = view === 'lobby' ? 0.44 : hasMedia || question?.type === 'html' ? 0.31 : 0.42;

  const firstBuzz = isPouncing(quiz) ? null : quiz.buzzer?.order[0]?.teamId;
  let focusId = null;
  if (view === 'intro') focusId = introId;
  else if (view === 'buzzer') focusId = firstBuzz || null;
  else if (announced && (view === 'question' || view === 'timer')) focusId = announced.id;

  const hideScore = !modesOf(quiz).projectorLeaderboard && view !== 'leaderboard';
  const order = quiz.buzzer?.order;
  const teams = useMemo(() => {
    const buzzed = new Set((order || []).map((entry) => entry.teamId));
    return quiz.teams.map((team, look) => ({
      ...team,
      look,
      hideScore,
      buzzed: buzzed.has(team.id),
    }));
  }, [quiz.teams, order, hideScore]);

  const no3d = stage === null;
  let content;
  const buzzMoment = Boolean(focusId) && view !== 'intro' && view !== 'buzzer';
  if (buzzMoment && !framed) {
    content = <BuzzMoment team={announced} isPassedOn={wasPassedOn(quiz)} />;
  } else if (framed && (view === 'question' || drawsAnswer)) {
    // Kept in place behind a buzz, so its animations and sound don't start over.
    content = (
      <>
        <div className={buzzMoment ? 'show-behind' : undefined}>
          <QuestionView key={question.id} quiz={quiz} question={question} revealed={drawsAnswer} />
        </div>
        {buzzMoment && <BuzzMoment team={announced} isPassedOn={wasPassedOn(quiz)} />}
      </>
    );
  } else {
    switch (view) {
      case 'lobby':
        content = <LobbyView quiz={quiz} />;
        break;
      case 'intro':
        content = <IntroView quiz={quiz} teamId={introId} onTeam={setIntroId} />;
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
      case 'slide':
        content = <SlideView key={question.id} question={question} />;
        break;
      default:
        content = <QuestionView key={question.id} quiz={quiz} question={question} />;
    }
  }

  return (
    <div
      data-view={view}
      className={`show ${fillsScreen ? 'show-filled' : ''} ${no3d ? 'show-no3d' : ''} ${stage ? 'show-3d' : ''}`}
      style={{ '--share': share }}
    >
      <div className="show-shade" aria-hidden="true" />
      <TeamStage
        teams={teams}
        view={isRound ? 'round' : SET_FOR_VIEW[view] || 'play'}
        share={share}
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
      <StageContext.Provider value={stage || null}>{content}</StageContext.Provider>
      {no3d && ['question', 'slide', 'answer', 'timer', 'lobby'].includes(view) && !fillsScreen && (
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
      {!fillsScreen && <PoweredBy className="show-powered" />}
      <WindowButtons />
    </div>
  );
}

/* ---- Moments ---- */

/** The team whose buzz is being announced, for a couple of seconds. */
function useBuzzMoment(quiz) {
  const { theme } = useTheme();
  const [team, setTeam] = useState(null);
  const seenRef = useRef(null);
  const sound = theme.buzzerSoundDataUrl;
  // A pounce is only listed beside the question, so everyone can keep reading.
  const first = isPouncing(quiz) ? null : quiz.buzzer?.order[0];
  const buzzKey = first ? `${quiz.buzzerEpoch}:${first.teamId}:${first.time}` : '';
  const isPassedOnRef = useRef(false);
  isPassedOnRef.current = wasPassedOn(quiz);
  const teamsRef = useRef(quiz.teams);
  teamsRef.current = quiz.teams;

  useEffect(() => {
    // A buzz from before this screen opened is old news.
    const isNew = seenRef.current !== null && seenRef.current !== buzzKey;
    seenRef.current = buzzKey;
    if (!buzzKey) {
      setTeam(null);
      return;
    }
    if (!isNew) return;
    const [, teamId] = buzzKey.split(':');
    setTeam(teamsRef.current.find((candidate) => candidate.id === teamId) || null);
    if (!isPassedOnRef.current) playBuzz(sound);
  }, [buzzKey, sound]);

  useEffect(() => {
    if (!team) return undefined;
    const timeout = window.setTimeout(() => setTeam(null), BUZZ_MOMENT_MS);
    return () => window.clearTimeout(timeout);
  }, [team]);

  return team;
}

/** A chime or a low buzz as an answer is marked. Undo makes no sound. */
function useScoreSound(events, stage) {
  const countRef = useRef(null);

  useEffect(() => {
    const before = countRef.current;
    countRef.current = events.length;
    // Scores from before this screen opened are old news.
    if (before === null || events.length <= before) return;
    const last = events.at(-1);
    const sound = soundOf(last);
    if (sound === 'right') playCorrect();
    if (sound !== 'wrong') return;
    playWrong();
    // The team sighs by itself when its score drops.
    if (last.delta === 0) stage?.sigh(last.teamId);
  }, [events, stage]);
}

/** Names a team for a few seconds after its phone drops off. */
function useOfflineNotice(quiz) {
  const [name, setName] = useState(null);
  const previousRef = useRef(null);

  useEffect(() => {
    const connected = new Set(quiz.teams.filter((team) => team.connected).map((team) => team.id));
    const lost = quiz.teams.find(
      (team) => previousRef.current?.has(team.id) && !connected.has(team.id),
    );
    if (lost) setName(lost.name);
    previousRef.current = connected;
  }, [quiz.teams]);

  useEffect(() => {
    if (!name) return undefined;
    const timeout = window.setTimeout(() => setName(null), 3500);
    return () => window.clearTimeout(timeout);
  }, [name]);

  return name;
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
      <strong className={`show-name ${name.length > 12 ? 'is-long' : ''}`}>{name}</strong>
    </>
  );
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
  const { link, qr } = useJoinCode(quiz.id);
  const joined = quiz.teams.filter((team) => team.connected).length;
  return (
    <Board className="show-lobby">
      {qr && <img className="show-qr" src={qr} alt="Scan to join this quiz" />}
      <div>
        <h1>Scan to join</h1>
        <p>Then type your team code.</p>
        <p className="show-link">{link.replace(/^https?:\/\//, '').replace(/\?.*$/, '')}</p>
        <p className="show-count" role="status">
          <strong>{joined}</strong> of {quiz.teams.length} in their seats
        </p>
      </div>
    </Board>
  );
}

function IntroView({ quiz, teamId, onTeam }) {
  const visitsRef = useRef(quiz.teams.map((team) => ({ id: team.id, ms: introMs(team) })));
  const [done, setDone] = useState(false);

  // One visit per team, then the whole line-up.
  useEffect(() => {
    const timeouts = [];
    const at = (ms, action) => timeouts.push(window.setTimeout(action, ms));
    let time = 1200;
    visitsRef.current.forEach(({ id, ms }) => {
      at(time, () => {
        onTeam(id);
        playSting();
      });
      time += ms;
    });
    at(time, () => {
      onTeam(null);
      setDone(true);
      playCorrect();
    });
    return () => {
      timeouts.forEach((timeout) => window.clearTimeout(timeout));
      onTeam(null);
    };
  }, [onTeam]);

  const team = quiz.teams.find((candidate) => candidate.id === teamId);
  if (!team) {
    return (
      <div className="show-title question-enter" key={done ? 'done' : 'start'}>
        <h1>{done ? 'Let’s play' : 'Meet the teams'}</h1>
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

function SlideView({ question }) {
  if (question.type === 'image-slide') return <Media question={question} filled />;
  // A round opens with a moment of its own, see `openRound` on the stage.
  const isRound = question.type === 'round-header';
  return (
    <Board
      className={`show-card ${isRound ? 'show-round' : ''}`}
      entrance={isRound ? '' : 'question-enter'}
    >
      <h1 className={textSize(question.text)}>{question.text}</h1>
      {question.body && <p>{question.body}</p>}
    </Board>
  );
}

function QuestionView({ quiz, question, revealed = false }) {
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
  const critical = left <= 5;
  const stage = useContext(StageContext);
  // The edge of the big screen burns down with the clock, and is whole without one.
  useEffect(() => stage?.setClock(part, critical), [stage, part, critical]);
  useEffect(() => () => stage?.setClock(1, false), [stage]);
  const radius = 44;
  const length = 2 * Math.PI * radius;
  return (
    <div
      className={`show-clock ${big ? 'is-big' : ''} ${critical ? 'is-critical' : ''}`}
      role="timer"
    >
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

function ScoresView({ quiz, plain }) {
  return (
    <div className="show-title show-title-top question-enter">
      <h1>Scores</h1>
      {plain && (
        <ol className="show-table">
          {byScore(quiz.teams).map((team) => (
            <li key={team.id}>
              <span>{ordinal(placeOf(team, quiz.teams))}</span>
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
  const [shown, setShown] = useState(podium.length + 1);
  const ready = stage !== undefined;

  useEffect(() => {
    if (!ready) return undefined;
    const timeouts = [];
    const at = (ms, action) => timeouts.push(window.setTimeout(action, ms));
    let time = 1400;
    for (let slot = podium.length; slot >= 1; slot -= 1) {
      const roll = slot === 1 ? 3.4 : 1.7;
      at(time, () => playDrumRoll(roll));
      time += roll * 1000;
      at(time, () => {
        setShown(slot);
        stage?.reveal(slot);
        if (slot === 1) playFanfare();
        else playCorrect();
      });
      time += 3600;
    }
    at(time - 1200, () => stage?.shower());
    at(time + 1800, () => stage?.shower());
    return () => timeouts.forEach((timeout) => window.clearTimeout(timeout));
  }, [ready, podium, stage]);

  const current = podium[shown - 1];
  return (
    <>
      {!stage && shown === 1 && <Confetti triggerKey={1} duration={6000} />}
      <div className="show-winner" key={shown} role="status">
        {current ? (
          <>
            <span className="show-tag">
              {current.place === 1 ? 'Winner' : `${ordinal(current.place)} place`}
            </span>
            <strong className={`show-name ${current.name.length > 12 ? 'is-long' : ''}`}>
              {current.name}
            </strong>
            <span className="show-points">{current.score} points</span>
          </>
        ) : (
          <strong className="show-name">And the winners are…</strong>
        )}
      </div>
    </>
  );
}

/* ---- Window ---- */

function WindowButtons() {
  const [full, setFull] = useState(false);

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
    <>
      {window.qnahutWindowControls && (
        <button
          type="button"
          onClick={() => window.qnahutWindowControls.close()}
          className="projector-fullscreen-toggle projector-close"
          aria-label="Close window"
          title="Close window"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        onClick={toggle}
        className="projector-fullscreen-toggle"
        aria-label={label}
        title={label}
      >
        <Icon size={16} aria-hidden="true" />
      </button>
    </>
  );
}
