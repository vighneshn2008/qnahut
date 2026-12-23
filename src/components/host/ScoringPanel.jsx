import { useEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { isPouncing } from '../../../server/buzzer.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { currentPoints } from '../../state/live.js';
import { isOut, wasPassedOn } from '../../state/passing.js';
import { ordinal, signed, undoText } from '../../utils/format.js';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';

export default function ScoringPanel() {
  const { quiz, applyScore, undoScore } = useQuiz();
  const question = quiz.questions[quiz.currentQuestionIndex];
  const canScore = Boolean(question) && !question.isSlide && !isPouncing(quiz);
  const last = quiz.scoreEvents.at(-1);

  return (
    <Panel
      title="Scores"
      action={
        <Button variant="ghost" icon={Undo2} onClick={undoScore} disabled={!last}>
          {undoText(last, quiz.teams)}
        </Button>
      }
    >
      <ul className="score-list">
        {quiz.teams.map((team) => (
          <ScoreRow
            key={team.id}
            team={team}
            place={quiz.buzzer.order.findIndex((entry) => entry.teamId === team.id)}
            pouncing={isPouncing(quiz)}
            isOut={isOut(quiz, team.id)}
            isPassedOn={wasPassedOn(quiz)}
            pounce={quiz.pounce?.answers[team.id]}
            points={
              canScore
                ? { ...currentPoints(quiz, team.id), allowPartial: question.allowPartial }
                : null
            }
            onScore={(delta, label) => applyScore(team.id, delta, label)}
          />
        ))}
      </ul>
    </Panel>
  );
}

function placeText(place, isOut, isPassedOn) {
  if (isOut) return 'Had a go';
  if (place < 0) return '';
  if (place > 0) return `${ordinal(place + 1)} buzz`;
  return isPassedOn ? 'Answering now' : 'Buzzed first';
}

function ScoreRow({ team, place, pouncing, isOut, isPassedOn, pounce, points, onScore }) {
  let note = placeText(place, isOut, isPassedOn);
  if (pounce) note = `Pounced: ${pounce}`;
  else if (pouncing) note = place >= 0 ? 'Pounced' : '';
  const [custom, setCustom] = useState('');
  const change = useScoreChange(team.score);

  function handleCustom(event) {
    event.preventDefault();
    const value = Number(custom);
    if (!value) return;
    onScore(value, 'custom');
    setCustom('');
  }

  return (
    <li className={`score-row ${place === 0 && !pouncing ? 'is-first' : ''}`}>
      <span className="score-name">
        {team.photo && <img src={team.photo} alt="" />}
        <span>{team.name}</span>
        {note && <small>{note}</small>}
      </span>
      <strong className={change ? `score-pop score-pop-${change}` : ''}>{team.score}</strong>
      {points && (
        <span className="score-buttons">
          <Button className="btn-right" onClick={() => onScore(points.right, 'correct')}>
            {signed(points.right)}
          </Button>
          {points.allowPartial && (
            <Button onClick={() => onScore(points.partial, 'partial')}>
              {signed(points.partial)}
            </Button>
          )}
          {points.canBeWrong && (
            <Button className="btn-wrong" onClick={() => onScore(points.wrong, 'wrong')}>
              {points.wrong === 0 ? 'Wrong' : signed(points.wrong)}
            </Button>
          )}
        </span>
      )}
      <form onSubmit={handleCustom}>
        <input
          type="number"
          step="any"
          className="input"
          placeholder="Other"
          aria-label={`Other points for ${team.name}, then Enter`}
          title="Type points, then press Enter"
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
        />
      </form>
    </li>
  );
}

/** 'up' or 'down' for a moment after a score changes. */
function useScoreChange(score) {
  const previous = useRef(score);
  const [change, setChange] = useState('');

  useEffect(() => {
    if (previous.current === score) return undefined;
    setChange(score > previous.current ? 'up' : 'down');
    previous.current = score;
    const timeout = window.setTimeout(() => setChange(''), 550);
    return () => window.clearTimeout(timeout);
  }, [score]);

  return change;
}
