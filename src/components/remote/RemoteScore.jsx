import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { isPouncing } from '../../../server/buzzer.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { answersOf } from '../../state/live.js';
import { undoText } from '../../utils/format.js';
import Button from '../common/Button.jsx';
import ScoreButtons from '../common/ScoreButtons.jsx';

/** Right and Wrong for one team: whoever is answering, unless another is chosen. */
export default function RemoteScore() {
  const { quiz, undoScore } = useQuiz();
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
  const answer = answersOf(quiz)[team?.id];
  const undoLabel = undoText(last, teams);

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
      <ScoreButtons teamId={team?.id} />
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
