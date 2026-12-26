import { RotateCcw, Zap } from 'lucide-react';
import { hasPounced, isPouncing, modesOf } from '../../../server/buzzer.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { answeringTeam, wasPassedOn } from '../../state/passing.js';
import { ordinal } from '../../utils/format.js';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';

/** Who was in when, and who has had a go. Nothing until there is something to tell. */
export default function BuzzPanel() {
  const { quiz, resetBuzzer } = useQuiz();
  const { order } = quiz.buzzer;
  const namesOf = (teams) => teams.map((team) => team.name).join(', ');
  const out = quiz.teams.filter((team) => quiz.passed?.out.includes(team.id));
  const pounced = quiz.teams.filter((team) => hasPounced(quiz, team.id));
  if (order.length === 0 && out.length === 0 && pounced.length === 0) return null;

  let title = 'Buzzes';
  if (modesOf(quiz).requireTextAnswer) title = 'Answers';
  if (isPouncing(quiz)) title = 'Pounce';

  return (
    <Panel
      className="tour-buzzes"
      title={title}
      action={
        <Button
          variant="ghost"
          icon={RotateCcw}
          onClick={resetBuzzer}
          disabled={!order.length && !out.length}
        >
          Clear
        </Button>
      }
    >
      {order.length > 0 && (
        <ol className="buzz-list">
          {order.map(({ teamId, time }, index) => (
            <li key={teamId} className={teamId === answeringTeam(quiz) ? 'is-first' : ''}>
              <span>{index === 0 && wasPassedOn(quiz) ? 'Turn' : ordinal(index + 1)}</span>
              <strong>{quiz.teams.find((team) => team.id === teamId)?.name}</strong>
              {index === 0 ? (
                <Zap size={17} fill="currentColor" aria-hidden="true" />
              ) : (
                <span>+{((time - order[0].time) / 1000).toFixed(2)} s</span>
              )}
            </li>
          ))}
        </ol>
      )}
      {pounced.length > 0 && <p className="buzz-out">Pounced: {namesOf(pounced)}</p>}
      {out.length > 0 && <p className="buzz-out">Had a go: {namesOf(out)}</p>}
    </Panel>
  );
}
