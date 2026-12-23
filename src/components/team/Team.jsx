import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';

export default function Team() {
  const { quiz, teamSession, online, buzz, submitTeamAnswer, enterRole, leaveTeam } = useQuiz();
  const { setView } = useNavigation();
  const [answerDraft, setAnswerDraft] = useState('');

  const team = quiz?.teams.find((t) => t.id === teamSession?.teamId);
  const buzzer = quiz?.buzzer || { order: [], answers: {}, locked: false };
  const myEntry = buzzer.order.find((entry) => entry.teamId === team?.id);
  const alreadyBuzzed = Boolean(myEntry);
  const hasAnswered = team ? buzzer.answers[team.id] !== undefined : false;
  const requiresTextAnswer = quiz?.modes.requireTextAnswer === true;
  const isSlide = quiz?.currentIsSlide === true;
  const canBuzz = online && !isSlide && !buzzer.locked && !alreadyBuzzed;

  useEffect(() => {
    enterRole('team');
  }, [enterRole]);

  // A new question starts with an empty box.
  useEffect(() => {
    setAnswerDraft('');
  }, [quiz?.buzzerEpoch]);

  if (!teamSession) {
    return (
      <main className="container" style={{ maxWidth: 420 }}>
        <Panel>
          <p>You have not joined a team yet.</p>
          <Button variant="primary" onClick={() => setView(VIEWS.JOIN)} style={{ marginTop: 12 }}>
            Enter a code
          </Button>
        </Panel>
      </main>
    );
  }

  if (!team) {
    return (
      <main className="container" style={{ maxWidth: 420 }}>
        <Panel>
          <p>Connecting to the quiz…</p>
          <Button variant="ghost" onClick={leaveTeam} style={{ marginTop: 12 }}>
            Join a different quiz
          </Button>
        </Panel>
      </main>
    );
  }

  function handleSubmitAnswer(event) {
    event.preventDefault();
    submitTeamAnswer(answerDraft);
  }

  function statusMessage() {
    if (!online) return 'Reconnecting…';
    if (isSlide) return 'Waiting for the next question.';
    if (hasAnswered) return 'Answer submitted — waiting for the host.';
    if (alreadyBuzzed) return 'You buzzed — waiting for the host.';
    if (buzzer.locked) return 'Buzzer locked.';
    return requiresTextAnswer ? 'Type your answer and submit.' : 'Ready — tap when you know it.';
  }

  return (
    <main className="container team-screen" style={{ maxWidth: 420, textAlign: 'center' }}>
      <Panel style={{ padding: 16 }}>
        <h2 style={{ fontSize: 20, marginBottom: 4 }}>{team.name}</h2>
        <p style={{ marginBottom: 14 }}>
          Score: <span className="mono">{team.score}</span>
        </p>

        {quiz.modes.buzzer || requiresTextAnswer ? (
          <>
            {!requiresTextAnswer && (
              <button
                type="button"
                onClick={buzz}
                disabled={!canBuzz}
                className={canBuzz ? 'pulse buzz-ready' : ''}
                style={{
                  width: 'min(200px, 60vw)',
                  height: 'min(200px, 60vw)',
                  clipPath: 'var(--clip-hexadecagon)',
                  border: 'none',
                  margin: '0 auto',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  background: canBuzz ? 'var(--color-accent-secondary)' : 'var(--color-bg-raised)',
                  color: canBuzz ? 'var(--color-bg-void)' : 'var(--color-text-muted)',
                  fontSize: 22,
                  fontWeight: 700,
                  fontFamily: 'var(--font-display)',
                  cursor: canBuzz ? 'pointer' : 'not-allowed',
                }}
              >
                <Zap size={36} aria-hidden="true" />
                BUZZ
              </button>
            )}

            <p
              role="status"
              style={{ marginTop: 14, fontSize: 15, color: 'var(--color-text-primary)' }}
            >
              {statusMessage()}
            </p>

            {requiresTextAnswer && !isSlide && !hasAnswered && (!buzzer.locked || myEntry) && (
              <form
                onSubmit={handleSubmitAnswer}
                className="stack gap-sm"
                style={{ marginTop: 12 }}
              >
                <input
                  className="input"
                  placeholder="Your answer"
                  value={answerDraft}
                  onChange={(e) => setAnswerDraft(e.target.value)}
                  maxLength={500}
                  autoFocus
                />
                <Button type="submit" variant="primary" block disabled={!answerDraft.trim()}>
                  Submit answer
                </Button>
              </form>
            )}
          </>
        ) : (
          <p>Buzzer mode is off for this quiz. Watch the shared screen for updates.</p>
        )}

        <Button variant="ghost" onClick={leaveTeam} style={{ marginTop: 16 }}>
          Leave team
        </Button>
      </Panel>
    </main>
  );
}
