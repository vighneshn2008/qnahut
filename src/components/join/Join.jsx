import { useEffect, useMemo, useRef, useState } from 'react';
import {
  clearLinkCode,
  joinQuiz,
  loadTeamSession,
  readDeepLink,
  readLinkCode,
} from '../../utils/sync.js';
import { playSound, wakeSound } from '../../utils/sound.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import Button from '../common/Button.jsx';
import TeamStage from '../stage/TeamStage.jsx';
import PhonePage from '../team/PhonePage.jsx';

export default function Join() {
  const { enterRole, joinAsTeam } = useQuiz();
  const { setView } = useNavigation();
  const [scanned] = useState(readLinkCode);
  const [identifier, setIdentifier] = useState(scanned);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(null);
  const { quizId } = readDeepLink();

  // The table shows the code as it is typed; an email stays private.
  const code = identifier.trim();
  const name = code && !code.includes('@') && code.length <= 8 ? code : 'Your team';
  const guests = useMemo(
    () => [{ id: 'guest', name, kind: 'team', look: 5, score: 0, hideScore: true }],
    [name],
  );

  useEffect(() => {
    enterRole('team');
  }, [enterRole]);

  // A phone that already joined this quiz goes straight back to its buzzer.
  useEffect(() => {
    const session = loadTeamSession();
    if (!scanned && session && quizId === session.quizId) setView(VIEWS.TEAM);
  }, [quizId, scanned, setView]);

  // Scanning a team's own code is all it takes.
  const sentRef = useRef(false);
  useEffect(() => {
    if (!scanned || sentRef.current) return;
    sentRef.current = true;
    clearLinkCode();
    handleSubmit();
  });

  async function handleSubmit(event) {
    event?.preventDefault();
    wakeSound();
    setError('');
    setBusy(true);
    try {
      joinAsTeam(await joinQuiz(quizId, code));
      playSound('join');
      setView(VIEWS.TEAM);
    } catch (joinError) {
      stage?.sigh('guest');
      setError(joinError.message);
      setBusy(false);
    }
  }

  return (
    <PhonePage
      set={<TeamStage teams={guests} view="solo" className="phone-stage" onStage={setStage} />}
    >
      <form onSubmit={handleSubmit} className="phone-form">
        <h1>Take your seat</h1>
        <label className="label" htmlFor="team-identifier">
          Team code or email from the quiz master
        </label>
        <input
          id="team-identifier"
          className="input phone-code"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          placeholder="1234"
          autoComplete="off"
          autoCapitalize="none"
          autoFocus
        />
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" block disabled={busy || !code}>
          {busy ? 'Joining…' : 'Join'}
        </Button>
      </form>
    </PhonePage>
  );
}
