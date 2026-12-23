import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { isPouncing } from '../../../server/buzzer.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { answersOf, currentPoints } from '../../state/live.js';
import { signed, undoText } from '../../utils/format.js';
import Button from '../common/Button.jsx';

/** Right and Wrong for one team: whoever is answering, unless another is chosen. */
export default function RemoteScore() {
  const { quiz, applyScore, undoScore } = useQuiz();
  const { teams, buzzer, questions, currentQuestionIndex, scoreEvents } = quiz;
  const [choice, setChoice] = useState({});
  const question = questions[currentQuestionIndex];
  const last = scoreEvents.at(-1);
  if (!question || question.isSlide || isPouncing(quiz)) return null;

  const answering = buzzer.order[0]?.teamId || '';
  // A choice lasts until someone else is answering or the question moves on.
  const turn = `${quiz.buzzerEpoch}:${answering}`;
  const chosen = choice.turn === turn ? choice.teamId : answering;
  const team = teams.find(({ id }) => id === chosen);
  const points = currentPoints(quiz, team?.id);
  const answer = answersOf(quiz)[team?.id];
  const undoLabel = undoText(last, teams);

  const give = (delta, label) => applyScore(team.id, delta, label);

  return (
    <section className="remote-score" aria-label="Scores">
      <select
        className="select"
        aria-label="Team"
        value={team?.id || ''}
        onChange={(event) => setChoice({ turn, teamId: event.target.value })}
      >
        <option value="" disabled>
          Choose a team
        </option>
        {teams.map(({ id, name, score }) => (
          <option key={id} value={id}>
            {name} · {score}
          </option>
        ))}
      </select>
      <Button
        className="btn-right"
        aria-label={`Right, ${signed(points.right)}`}
        disabled={!team}
        onClick={() => give(points.right, 'correct')}
      >
        {signed(points.right)}
      </Button>
      {question.allowPartial && (
        <Button
          aria-label={`Partly right, ${signed(points.partial)}`}
          disabled={!team}
          onClick={() => give(points.partial, 'partial')}
        >
          {signed(points.partial)}
        </Button>
      )}
      {points.canBeWrong && (
        <Button
          className="btn-wrong"
          aria-label={`Wrong, ${signed(points.wrong)}`}
          disabled={!team}
          onClick={() => give(points.wrong, 'wrong')}
        >
          {points.wrong === 0 ? 'Wrong' : signed(points.wrong)}
        </Button>
      )}
      <Button
        variant="ghost"
        className="btn-icon"
        icon={Undo2}
        iconSize={20}
        aria-label={undoLabel}
        title={undoLabel}
        disabled={!last}
        onClick={undoScore}
      />
      {answer !== undefined && <p>{answer}</p>}
    </section>
  );
}
