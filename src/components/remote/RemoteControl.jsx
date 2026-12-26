import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  LayoutList,
  Pause,
  Play,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { isPouncing } from '../../../server/buzzer.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { formatTime, ordinal } from '../../utils/format.js';
import { loginAsHost } from '../../utils/sync.js';
import { canPass } from '../../state/passing.js';
import { usesFrame } from '../../live/frameDocument.js';
import Button from '../common/Button.jsx';
import QuizEnded from '../common/QuizEnded.jsx';
import LiveFrame from '../common/LiveFrame.jsx';
import StepControls from '../common/StepControls.jsx';
import TimeBar from '../common/TimeBar.jsx';
import TablesNote from '../common/TablesNote.jsx';
import ViewButtons from '../common/ViewButtons.jsx';
import TeamStage from '../stage/TeamStage.jsx';
import PhonePage from '../team/PhonePage.jsx';
import RemoteScore from './RemoteScore.jsx';
import RemoteSlides from './RemoteSlides.jsx';

// Who waits at the sign-in: the quiz master in person.
const QUIZ_MASTER = [
  {
    id: 'master',
    name: 'Quiz master',
    kind: 'solo',
    look: 0,
    hideScore: true,
    faces: [{ skin: '#D9A27C', hair: '#4A2C1E', style: 'quiff', glasses: true, host: true }],
  },
];

/** The phone shakes whenever somebody new is first, so its owner can look up. */
function useBuzzShake(quiz) {
  const first = quiz && !isPouncing(quiz) ? quiz.buzzer.order[0] : null;
  const key = first ? `${quiz.buzzerEpoch}:${first.teamId}` : '';
  const lastRef = useRef(null);
  useEffect(() => {
    if (key && lastRef.current !== null && lastRef.current !== key)
      navigator.vibrate?.([140, 60, 140]);
    lastRef.current = key;
  }, [key]);
}

export default function RemoteControl() {
  const {
    quiz,
    remoteQuizId,
    remoteKey,
    online,
    ended,
    syncError,
    enterRole,
    unlockRemote,
    findRemoteQuiz,
    timerStart,
    timerPause,
    timerReset,
    nextQuestion,
    prevQuestion,
    gotoQuestionById,
    resetBuzzer,
    passOn,
    closePounce,
    setProjectorView,
    revealProjectorQuestion,
  } = useQuiz();
  const [hostPassword, setHostPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [showsSlides, setShowsSlides] = useState(false);
  const closeSlides = useCallback(() => {
    setShowsSlides(false);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    enterRole('remote');
  }, [enterRole]);
  useBuzzShake(quiz);

  // A link without ?quiz= controls whichever quiz is running.
  useEffect(() => {
    if (remoteQuizId && remoteKey) return undefined;
    findRemoteQuiz();
    const interval = window.setInterval(findRemoteQuiz, 3000);
    return () => window.clearInterval(interval);
  }, [findRemoteQuiz, remoteKey, remoteQuizId]);

  async function handleUnlock(event) {
    event.preventDefault();
    setPasswordError('');
    try {
      const session = await loginAsHost(remoteQuizId, hostPassword);
      setHostPassword('');
      unlockRemote(session.quizId, session.remoteKey);
    } catch (error) {
      setPasswordError(error.message);
    }
  }

  if (ended) {
    return (
      <PhonePage className="phone-message">
        <QuizEnded until={ended} />
      </PhonePage>
    );
  }

  if (!remoteKey) {
    return (
      <PhonePage set={<TeamStage teams={QUIZ_MASTER} view="solo" className="phone-stage" />}>
        <form className="phone-form" onSubmit={handleUnlock}>
          <h1>Quiz master’s remote</h1>
          <label className="label" htmlFor="remote-password">
            Host password
          </label>
          <input
            id="remote-password"
            className="input"
            type="password"
            value={hostPassword}
            onChange={(e) => setHostPassword(e.target.value)}
            autoFocus
            autoComplete="current-password"
          />
          {passwordError && (
            <p role="alert" className="form-error">
              {passwordError}
            </p>
          )}
          <Button variant="primary" type="submit" block disabled={!hostPassword}>
            Unlock
          </Button>
        </form>
      </PhonePage>
    );
  }

  if (!quiz) {
    return (
      <PhonePage className="phone-message">
        <h1>Connecting to the quiz…</h1>
      </PhonePage>
    );
  }

  const { questions, currentQuestionIndex: index, timer, buzzer, projectorView } = quiz;
  const question = questions[index];
  const showingAnswer = projectorView === 'answer';
  const nameOf = (id) => quiz.teams.find((team) => team.id === id)?.name;

  /** From the list of slides. Whoever picks one wants the room to see it. */
  function goTo(id) {
    gotoQuestionById(id);
    setProjectorView('question');
    closeSlides();
  }

  function toggleAnswer() {
    if (showingAnswer) {
      setProjectorView('question');
      return;
    }
    revealProjectorQuestion();
    setProjectorView('answer');
  }

  return (
    <>
      {showsSlides && (
        <RemoteSlides
          questions={questions}
          currentId={question?.id}
          onGo={goTo}
          onClose={closeSlides}
        />
      )}
      <main className="remote" hidden={showsSlides}>
        {(syncError || !online) && (
          <div role="alert" className="sync-banner">
            {syncError || 'Reconnecting…'}
          </div>
        )}

        <div className="remote-half">
          <section className="remote-now">
            <div className="now-top">
              <span>{question?.isSlide ? 'Slide' : question?.roundName || 'Question'}</span>
              {question ? (
                <Button icon={LayoutList} iconSize={18} onClick={() => setShowsSlides(true)}>
                  {index + 1} of {questions.length}, see all
                </Button>
              ) : (
                <span>No questions</span>
              )}
            </div>
            {usesFrame(question) ? (
              <LiveFrame question={question} role="host" revealed={showingAnswer} />
            ) : (
              question?.text && <p className="remote-question">{question.text}</p>
            )}
            {question?.answer && (
              <p className="now-answer">
                <span>Answer</span> {question.answer}
              </p>
            )}
            <StepControls />
          </section>

          {isPouncing(quiz) && (
            <section className="remote-buzz">
              <p>
                <strong>Pounce</strong>{' '}
                {buzzer.order.map(({ teamId }) => nameOf(teamId)).join(', ')}
              </p>
              <Button onClick={closePounce}>Close</Button>
            </section>
          )}

          {buzzer.order.length > 0 && !isPouncing(quiz) && (
            <section
              className="remote-buzz"
              key={`${quiz.buzzerEpoch}:${buzzer.order[0].teamId}`}
              aria-live="polite"
            >
              <Zap size={26} fill="currentColor" aria-hidden="true" />
              <ol>
                {buzzer.order.slice(0, 4).map((entry, i) => (
                  <li key={entry.teamId}>
                    <span>{ordinal(i + 1)}</span> <strong>{nameOf(entry.teamId)}</strong>
                  </li>
                ))}
              </ol>
              {canPass(quiz) && (
                <Button onClick={() => passOn(buzzer.order[0].teamId)}>Pass on</Button>
              )}
              <Button onClick={resetBuzzer}>Clear</Button>
            </section>
          )}

          <RemoteScore />
        </div>

        <div className="remote-half">
          <ViewButtons chosen={projectorView} onChoose={setProjectorView} />
          <TablesNote />

          <div className="remote-pad">
            <TimeBar quiz={quiz} />
            <div className="remote-timer">
              <span className="host-timer">{formatTime(timer.remaining)}</span>
              <Button
                icon={timer.running ? Pause : Play}
                iconSize={22}
                onClick={timer.running ? timerPause : timerStart}
                aria-label={timer.running ? 'Pause timer' : 'Start timer'}
              />
              <Button
                icon={RotateCcw}
                iconSize={20}
                onClick={timerReset}
                aria-label="Reset timer"
              />
            </div>
            <Button block icon={Eye} onClick={toggleAnswer} disabled={!question?.answer}>
              {showingAnswer ? 'Hide answer' : 'Show answer'}
            </Button>
          </div>

          <div className="remote-steps">
            <Button
              icon={ChevronLeft}
              iconSize={26}
              onClick={prevQuestion}
              disabled={index === 0}
              aria-label="Previous"
            />
            <Button
              variant="primary"
              onClick={nextQuestion}
              disabled={!question || index >= questions.length - 1}
            >
              Next <ChevronRight size={26} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </main>
    </>
  );
}
