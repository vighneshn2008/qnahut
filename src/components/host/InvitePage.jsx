import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Printer } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useJoinCode } from '../../hooks/useJoinCode.js';
import { suggestedName, writeLink } from '../../utils/files.js';
import Button from '../common/Button.jsx';
import NetworkHint from './NetworkHint.jsx';

/**
 * Teams come up one at a time. A code stays hidden until its own team is at the
 * desk, and disappears as soon as they are in or the next team is called.
 */
export default function InvitePage({ onBack }) {
  const { quiz } = useQuiz();
  const { teams } = quiz;
  const [teamId, setTeamId] = useState(
    () => (teams.find((team) => !team.connected) || teams[0])?.id,
  );
  const [shown, setShown] = useState(false);
  const mainRef = useRef(null);
  const index = Math.max(
    0,
    teams.findIndex((team) => team.id === teamId),
  );
  const team = teams[index];
  const joined = teams.filter((other) => other.connected).length;
  const next =
    [...teams.slice(index + 1), ...teams.slice(0, index)].find((other) => !other.connected) || null;

  function call(id) {
    setShown(false);
    setTeamId(id);
  }

  const isIn = team?.connected === true;
  useEffect(() => {
    if (isIn) setShown(false);
  }, [isIn]);
  useEffect(() => mainRef.current?.querySelector('.btn-primary')?.focus(), [teamId, shown, isIn]);

  if (!team) return null;

  return (
    <main className="sub-page">
      <header className="sub-head">
        <Button variant="ghost" icon={ArrowLeft} onClick={onBack}>
          Desk
        </Button>
        <h1>Invite teams</h1>
        <span className="sub-count">
          {joined} of {teams.length} in
        </span>
        <TableCards quiz={quiz} />
      </header>

      <div className="invite">
        <ol className="invite-list" aria-label="Teams">
          {teams.map((other) => (
            <li key={other.id}>
              <button
                type="button"
                aria-current={other.id === team.id}
                onClick={() => call(other.id)}
              >
                <span>{other.name}</span>
                {other.connected && <Check size={18} aria-label="Joined" />}
              </button>
            </li>
          ))}
        </ol>

        <section
          className="invite-team"
          ref={mainRef}
          key={`${team.id}${shown}${isIn}`}
          aria-live="polite"
        >
          {isIn ? (
            <>
              <span className="invite-tick">
                <Check size={56} strokeWidth={3} aria-hidden="true" />
              </span>
              <h2>{team.name}</h2>
              <p>They’re in.</p>
              {next ? (
                <Button variant="primary" className="btn-big" onClick={() => call(next.id)}>
                  Call {next.name} <ArrowRight size={20} aria-hidden="true" />
                </Button>
              ) : (
                <Button variant="primary" className="btn-big" onClick={onBack}>
                  Everyone is in
                </Button>
              )}
            </>
          ) : shown ? (
            <TeamCode team={team} quizId={quiz.id}>
              <Button icon={EyeOff} onClick={() => setShown(false)}>
                Hide
              </Button>
              {next && (
                <Button variant="primary" onClick={() => call(next.id)}>
                  Next team <ArrowRight size={18} aria-hidden="true" />
                </Button>
              )}
            </TeamCode>
          ) : (
            <>
              {team.photo && <img className="invite-photo" src={team.photo} alt="" />}
              <p>Call up</p>
              <h2>{team.name}</h2>
              <Button
                variant="primary"
                className="btn-big"
                icon={Eye}
                iconSize={20}
                onClick={() => setShown(true)}
              >
                Show their code
              </Button>
              <p className="invite-note">Only this team should be looking.</p>
            </>
          )}
        </section>
      </div>
      <NetworkHint />
    </main>
  );
}

/** Makes a PDF with a page to stand on the table of each team. */
function TableCards({ quiz }) {
  const { theme } = useTheme();
  const [state, setState] = useState('');

  async function make() {
    setState('busy');
    try {
      const { makeTableCards } = await import('../../utils/tableCards.js');
      const pdf = await makeTableCards({ quiz, theme });
      const name = suggestedName(quiz.name).replace(/\.qnahut$/, ' table cards.pdf');
      await writeLink({ name, download: true }, pdf);
      setState('');
    } catch (error) {
      console.error('The table cards could not be made.', error);
      setState('failed');
    }
  }

  return (
    <>
      {state === 'failed' && (
        <span role="alert" className="form-error">
          The cards couldn’t be made. Try again.
        </span>
      )}
      <Button icon={Printer} onClick={make} disabled={state === 'busy'}>
        {state === 'busy' ? 'Making the PDF…' : 'Table cards (PDF)'}
      </Button>
    </>
  );
}

function TeamCode({ team, quizId, children }) {
  const { qr, link } = useJoinCode(quizId, team.code);
  const address = link.replace(/^https?:\/\//, '').replace(/\?.*$/, '');
  return (
    <>
      <h2>{team.name}</h2>
      {qr ? (
        <img className="qr" src={qr} alt={`QR code for ${team.name}`} />
      ) : (
        <div className="qr" />
      )}
      <p>
        Scan to join. Or open <strong>{address}</strong> and type
      </p>
      <strong className="big-code">{team.code}</strong>
      <div className="row gap-sm wrap">{children}</div>
    </>
  );
}
