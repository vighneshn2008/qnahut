import { ClipboardList, CornerDownRight, Lock, Zap } from 'lucide-react';
import { hasPounced, isPouncing, modesOf } from '../../../server/buzzer.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { answersOf } from '../../state/live.js';
import { answeringTeam, canPass, wasPassedOn } from '../../state/passing.js';
import Button from '../common/Button.jsx';
import ScoreButtons from '../common/ScoreButtons.jsx';

/**
 * The strip under the question. It lights up when a team buzzes, with Right and Wrong at
 * hand. It is there before that too, so that no button moves away from under the mouse.
 */
export default function Answering() {
  const { quiz, passOn, closePounce, setProjectorView } = useQuiz();
  const modes = modesOf(quiz);
  const passes = canPass(quiz);
  const isOpen = modes.buzzer || modes.requireTextAnswer || passes;
  // Some games have buttons of their own instead of buzzers.
  if (!isOpen || quiz.live?.buzzers === false) return null;

  const answering = answeringTeam(quiz);
  const team = quiz.teams.find(({ id }) => id === answering);

  if (!team) {
    const pouncing = isPouncing(quiz);
    return (
      <div className="answering">
        <Zap size={22} aria-hidden="true" />
        <p>{waitingText(quiz)}</p>
        {pouncing && (
          <Button variant="primary" icon={Lock} onClick={closePounce}>
            Close the pounce
          </Button>
        )}
        {!pouncing && Object.keys(answersOf(quiz)).length > 0 && (
          <Button icon={ClipboardList} onClick={() => setProjectorView('answers')}>
            Show team answers
          </Button>
        )}
      </div>
    );
  }

  const how = wasPassedOn(quiz) ? 'Answering now' : 'Buzzed first';
  return (
    <div className="answering is-lit" key={`${quiz.buzzerEpoch}:${team.id}`} role="status">
      <Zap size={30} fill="currentColor" aria-hidden="true" />
      <p>
        <strong>{team.name}</strong>
        <span>{quiz.buzzer.answers[team.id] ?? how}</span>
      </p>
      <div className="answering-keys">
        {passes && (
          <Button icon={CornerDownRight} onClick={() => passOn(team.id)}>
            Pass it on
          </Button>
        )}
        <ScoreButtons teamId={team.id} isWordy />
      </div>
    </div>
  );
}

function waitingText(quiz) {
  const { teams, buzzer } = quiz;
  const modes = modesOf(quiz);
  const out = quiz.passed?.out || [];
  const count = buzzer.order.length;
  const some = `${count} of ${teams.length} teams`;
  if (isPouncing(quiz)) return count ? `Pounced: ${some}` : 'Pounce is open';
  if (modes.requireTextAnswer && modes.allowMultipleBuzzes)
    return count ? `Answered: ${some}` : 'Waiting for their answers';
  if (teams.every(({ id }) => out.includes(id) || hasPounced(quiz, id)))
    return 'Every team has had a go';
  if (out.length > 0) return 'Passed on. The other teams can buzz now';
  if (!modes.buzzer && !modes.requireTextAnswer) return 'Score a team, and a wrong answer moves on';
  return modes.requireTextAnswer ? 'Waiting for an answer' : 'Waiting for a buzz';
}
