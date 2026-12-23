import { useEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { ordinal } from '../../utils/format.js';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';

const signed = (value) => (value > 0 ? `+${value}` : `${value}`);

export default function ScoringPanel() {
  const { quiz, applyScore, undoScore } = useQuiz();
  const question = quiz.questions[quiz.currentQuestionIndex];
  const canScore = Boolean(question) && !question.isSlide;
  const last = quiz.scoreEvents.at(-1);
  const lastTeam = quiz.teams.find((team) => team.id === last?.teamId);

  return (
    <Panel
      title="Scores"
      action={
        <Button variant="ghost" icon={Undo2} onClick={undoScore} disabled={!last}>
          {lastTeam ? `Undo ${signed(last.delta)} ${lastTeam.name}` : 'Undo'}
        </Button>
      }
    >
      <ul className="score-list">
        {quiz.teams.map((team) => (
          <ScoreRow
            key={team.id}
            team={team}
            place={quiz.buzzer.order.findIndex((entry) => entry.teamId === team.id)}
            question={canScore ? question : null}
            onScore={(delta, label) => applyScore(team.id, delta, label)}
          />
        ))}
      </ul>
    </Panel>
  );
}

function ScoreRow({ team, place, question, onScore }) {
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
        {place >= 0 && <small>{place === 0 ? 'Buzzed first' : `${ordinal(place + 1)} buzz`}</small>}
      </span>
      <strong className={change ? `score-pop score-pop-${change}` : ''}>{team.score}</strong>
      {question && (
        <span className="score-buttons">
          <Button className="btn-right" onClick={() => onScore(question.pointsCorrect, 'correct')}>
            {signed(question.pointsCorrect)}
          </Button>
          {question.allowPartial && (
            <Button onClick={() => onScore(question.pointsPartial, 'partial')}>
              {signed(question.pointsPartial)}
            </Button>
          )}
          <Button className="btn-wrong" onClick={() => onScore(question.pointsWrong, 'wrong')}>
            {signed(question.pointsWrong)}
          </Button>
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
