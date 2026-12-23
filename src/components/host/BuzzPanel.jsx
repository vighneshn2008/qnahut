import { RotateCcw } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { ordinal } from '../../utils/format.js';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';

export default function BuzzPanel() {
  const { quiz, resetBuzzer } = useQuiz();
  if (!quiz.modes.buzzer && !quiz.modes.requireTextAnswer) return null;
  const { order, answers } = quiz.buzzer;
  const nameOf = (id) => quiz.teams.find((team) => team.id === id)?.name;

  return (
    <Panel
      title="Buzzes"
      action={
        <Button variant="ghost" icon={RotateCcw} onClick={resetBuzzer} disabled={!order.length}>
          Clear
        </Button>
      }
    >
      {order.length === 0 ? (
        <p>Nobody has buzzed yet.</p>
      ) : (
        <ol className="buzz-list">
          {order.map((entry, index) => (
            <li key={entry.teamId} className={index === 0 ? 'is-first' : ''}>
              <span>{ordinal(index + 1)}</span>
              <strong>
                {nameOf(entry.teamId)}
                {answers[entry.teamId] !== undefined && <em>{answers[entry.teamId]}</em>}
              </strong>
              {index > 0 && <span>+{((entry.time - order[0].time) / 1000).toFixed(2)} s</span>}
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
