import { useEffect, useState } from 'react';
import { joinQuiz, loadTeamSession, readDeepLink } from '../../utils/sync.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';

export default function Join() {
  const { enterRole, joinAsTeam } = useQuiz();
  const { setView } = useNavigation();
  const [identifier, setIdentifier] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { quizId } = readDeepLink();

  useEffect(() => {
    enterRole('team');
  }, [enterRole]);

  // A phone that already joined this quiz goes straight back to its buzzer.
  useEffect(() => {
    const session = loadTeamSession();
    if (session && quizId === session.quizId) setView(VIEWS.TEAM);
  }, [quizId, setView]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      joinAsTeam(await joinQuiz(quizId, identifier.trim()));
      setView(VIEWS.TEAM);
    } catch (joinError) {
      setError(joinError.message);
      setBusy(false);
    }
  }

  return (
    <main className="container" style={{ maxWidth: 420 }}>
      <Panel title="Join a quiz">
        <form onSubmit={handleSubmit} className="stack gap-md">
          <div>
            <label className="label" htmlFor="team-identifier">
              Team code or email
            </label>
            <input
              id="team-identifier"
              className="input"
              style={{ fontSize: 18, textAlign: 'center' }}
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="e.g. 1234 or team@example.com"
              autoFocus
            />
          </div>
          <p style={{ fontSize: 13 }}>Enter the code or email given by the host.</p>
          {error && <p style={{ color: 'var(--color-accent-secondary)', fontSize: 13 }}>{error}</p>}
          <Button type="submit" variant="primary" block disabled={busy || !identifier.trim()}>
            Join
          </Button>
        </form>
      </Panel>
    </main>
  );
}
