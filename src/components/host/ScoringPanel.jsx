import { useEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { currentPoints } from '../../state/live.js';
import { canPass, isOut, wasPassedOn } from '../../state/passing.js';
import { ordinal } from '../../utils/format.js';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';

const signed = (value) => (value > 0 ? `+${value}` : `${value}`);

export default function ScoringPanel() {
  const { quiz, applyScore, undoScore } = useQuiz();
  const question = quiz.questions[quiz.currentQuestionIndex];
  const canScore = Boolean(question) && !question.isSlide;
  const points = currentPoints(quiz);
  const last = quiz.scoreEvents.at(-1);
  const passes = canPass(quiz);
  const lastTeam = quiz.teams.find((team) => team.id === last?.teamId);

  return (
    <Panel
      title="Scores"
      action={
        <Button variant="ghost" icon={Undo2} onClick={undoScore} disabled={!last}>
          {lastTeam
            ? `Undo ${last.label === 'pass' ? 'pass' : signed(last.delta)} ${lastTeam.name}`
            : 'Undo'}
        </Button>
      }
    >
      <ul className="score-list">
        {quiz.teams.map((team) => (
          <ScoreRow
            key={team.id}
            team={team}
            place={quiz.buzzer.order.findIndex((entry) => entry.teamId === team.id)}
            isOut={isOut(quiz, team.id)}
            isPassedOn={wasPassedOn(quiz)}
            points={canScore ? { ...points, allowPartial: question.allowPartial, passes } : null}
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

function ScoreRow({ team, place, isOut, isPassedOn, points, onScore }) {
  const note = placeText(place, isOut, isPassedOn);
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
    <li className={`score-row ${place === 0 ? 'is-first' : ''}`}>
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
          {(points.wrong !== 0 || points.passes) && (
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
