import { CornerDownRight, RotateCcw } from 'lucide-react';
import { modesOf } from '../../../server/buzzer.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { canPass, wasPassedOn } from '../../state/passing.js';
import { ordinal } from '../../utils/format.js';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';

export default function BuzzPanel() {
  const { quiz, passOn, resetBuzzer } = useQuiz();
  const modes = modesOf(quiz);
  const passes = canPass(quiz);
  if (!modes.buzzer && !modes.requireTextAnswer && !passes) return null;
  const { order, answers } = quiz.buzzer;
  const nameOf = (id) => quiz.teams.find((team) => team.id === id)?.name;
  const out = quiz.passed?.out || [];
  const isOver = quiz.teams.every((team) => out.includes(team.id));

  function emptyText() {
    if (isOver) return 'Every team has had a go.';
    if (out.length > 0) return 'Passed on. The other teams can buzz now.';
    return modes.buzzer ? 'Nobody has buzzed yet.' : 'No team has answered yet.';
  }

  return (
    <Panel
      title="Buzzes"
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
      {order.length === 0 ? (
        <p>{emptyText()}</p>
      ) : (
        <ol className="buzz-list">
          {order.map((entry, index) => (
            <li key={entry.teamId} className={index === 0 ? 'is-first' : ''}>
              <span>{index === 0 && wasPassedOn(quiz) ? 'Turn' : ordinal(index + 1)}</span>
              <strong>
                {nameOf(entry.teamId)}
                {answers[entry.teamId] !== undefined && <em>{answers[entry.teamId]}</em>}
              </strong>
              {index > 0 && <span>+{((entry.time - order[0].time) / 1000).toFixed(2)} s</span>}
            </li>
          ))}
        </ol>
      )}
      {out.length > 0 && !isOver && (
        <p className="buzz-out">Had a go: {out.map(nameOf).filter(Boolean).join(', ')}</p>
      )}
      {passes && order.length > 0 && (
        <Button block icon={CornerDownRight} onClick={() => passOn(order[0].teamId)}>
          Pass it on, no points lost
        </Button>
      )}
    </Panel>
  );
}
