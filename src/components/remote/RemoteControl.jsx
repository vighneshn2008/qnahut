import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Pause, Play, RotateCcw } from 'lucide-react';
import { isPouncing } from '../../../server/buzzer.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { PROJECTOR_VIEWS } from '../../data/projectorViews.js';
import { formatTime, ordinal } from '../../utils/format.js';
import { loginAsHost } from '../../utils/sync.js';
import { canPass } from '../../state/passing.js';
import { usesFrame } from '../../live/frameDocument.js';
import Button from '../common/Button.jsx';
import QuizEnded from '../common/QuizEnded.jsx';
import LiveFrame from '../common/LiveFrame.jsx';
import StepControls from '../common/StepControls.jsx';
import RemoteScore from './RemoteScore.jsx';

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
    resetBuzzer,
    passOn,
    closePounce,
    setProjectorView,
    revealProjectorQuestion,
  } = useQuiz();
  const [hostPassword, setHostPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    enterRole('remote');
  }, [enterRole]);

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
      <main className="phone phone-message">
        <QuizEnded until={ended} />
      </main>
    );
  }

  if (!remoteKey) {
    return (
      <main className="phone phone-message">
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
      </main>
    );
  }

  if (!quiz) {
    return (
      <main className="phone phone-message">
        <h1>Connecting to the quiz…</h1>
      </main>
    );
  }

  const { questions, currentQuestionIndex: index, timer, buzzer, projectorView } = quiz;
  const question = questions[index];
  const showingAnswer = projectorView === 'answer';
  const nameOf = (id) => quiz.teams.find((team) => team.id === id)?.name;

  function toggleAnswer() {
    if (showingAnswer) {
      setProjectorView('question');
      return;
    }
    revealProjectorQuestion();
    setProjectorView('answer');
  }

  return (
    <main className="remote">
      {(syncError || !online) && (
        <div role="alert" className="sync-banner">
          {syncError || 'Reconnecting…'}
        </div>
      )}

      <section className="remote-now">
        <div className="now-top">
          <span>{question?.isSlide ? 'Slide' : question?.roundName || 'Question'}</span>
          <span>{question ? `${index + 1} of ${questions.length}` : 'No questions'}</span>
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
            <strong>Pounce</strong> {buzzer.order.map(({ teamId }) => nameOf(teamId)).join(', ')}
          </p>
          <Button onClick={closePounce}>Close</Button>
        </section>
      )}

      {buzzer.order.length > 0 && !isPouncing(quiz) && (
        <section className="remote-buzz">
          <ol>
            {buzzer.order.slice(0, 4).map((entry, i) => (
              <li key={entry.teamId}>
                <span>{ordinal(i + 1)}</span> <strong>{nameOf(entry.teamId)}</strong>
              </li>
            ))}
          </ol>
          {canPass(quiz) && <Button onClick={() => passOn(buzzer.order[0].teamId)}>Pass on</Button>}
          <Button onClick={resetBuzzer}>Clear</Button>
        </section>
      )}

      <RemoteScore />

      <div className="remote-views" role="group" aria-label="On the big screen">
        {PROJECTOR_VIEWS.map(({ view, label }) => (
          <button
            key={view}
            type="button"
            className="view-button"
            aria-pressed={projectorView === view}
            onClick={() => setProjectorView(view)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="remote-pad">
        <div className="remote-timer">
          <span className={`host-timer ${timer.remaining <= 5 ? 'is-critical' : ''}`}>
            {formatTime(timer.remaining)}
          </span>
          <Button
            icon={timer.running ? Pause : Play}
            iconSize={22}
            onClick={timer.running ? timerPause : timerStart}
            aria-label={timer.running ? 'Pause timer' : 'Start timer'}
          />
          <Button icon={RotateCcw} iconSize={20} onClick={timerReset} aria-label="Reset timer" />
        </div>
        <Button block icon={Eye} onClick={toggleAnswer} disabled={!question?.answer}>
          {showingAnswer ? 'Hide answer' : 'Show answer'}
        </Button>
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
  );
}
