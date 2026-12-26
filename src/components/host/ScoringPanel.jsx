import { useEffect, useRef, useState } from 'react';
import { Crown, Undo2, Zap } from 'lucide-react';
import { hasPounced, isPouncing, modesOf } from '../../../server/buzzer.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { answersOf } from '../../state/live.js';
import { answeringTeam, isOut, wasPassedOn } from '../../state/passing.js';
import { ordinal, signed, undoText } from '../../utils/format.js';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';
import ScoreButtons from '../common/ScoreButtons.jsx';

export default function ScoringPanel() {
  const { quiz, applyScore, undoScore } = useQuiz();
  const last = quiz.scoreEvents.at(-1);
  const answering = answeringTeam(quiz);
  const best = Math.max(0, ...quiz.teams.map(({ score }) => Number(score) || 0));

  return (
    <Panel
      className="tour-scores"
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
            isLead={best > 0 && Number(team.score) === best}
            isAnswering={answering === team.id}
            note={noteOn(quiz, team.id)}
            answer={answersOf(quiz)[team.id]}
            onAdd={(points) => applyScore(team.id, points, 'custom')}
          />
        ))}
      </ul>
    </Panel>
  );
}

/** What a team did about this question, in a word or two. */
function noteOn(quiz, teamId) {
  const place = quiz.buzzer.order.findIndex((entry) => entry.teamId === teamId);
  if (hasPounced(quiz, teamId) || (isPouncing(quiz) && place >= 0)) return 'Pounced';
  if (isOut(quiz, teamId)) return 'Had a go';
  if (place < 0) return '';
  if (modesOf(quiz).requireTextAnswer) return ordinal(place + 1);
  if (place > 0) return `${ordinal(place + 1)} buzz`;
  return wasPassedOn(quiz) ? 'Answering now' : 'Buzzed first';
}

function ScoreRow({ team, isLead, isAnswering, note, answer, onAdd }) {
  const [custom, setCustom] = useState('');
  const change = useScoreChange(team.score);

  function handleCustom(event) {
    event.preventDefault();
    const value = Number(custom);
    if (!value) return;
    onAdd(value);
    setCustom('');
  }

  const phone = team.connected ? 'Phone connected' : 'No phone connected';

  return (
    <li className={`score-row ${isAnswering ? 'is-first' : ''}`}>
      <i
        className={`phone-dot ${team.connected ? 'is-on' : ''}`}
        role="img"
        aria-label={phone}
        title={phone}
      />
      <span className="score-name">
        {team.photo && <img src={team.photo} alt="" />}
        <span>{team.name}</span>
        {isLead && <Crown size={18} className="score-lead" aria-label="In the lead" />}
        {note && (
          <small>
            {isAnswering && <Zap size={15} fill="currentColor" aria-hidden="true" />}
            {note}
          </small>
        )}
        {answer !== undefined && <q>{answer}</q>}
      </span>
      <strong className="score-points" key={change?.at}>
        {team.score}
        {change && (
          <em className={change.points > 0 ? 'is-up' : 'is-down'} aria-hidden="true">
            {signed(change.points)}
          </em>
        )}
      </strong>
      <ScoreButtons teamId={team.id} />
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

/** What was just added to a score, or taken off it: { points, at }. */
function useScoreChange(score) {
  const previous = useRef(score);
  const [change, setChange] = useState(null);

  useEffect(() => {
    if (previous.current === score) return;
    setChange({ points: score - previous.current, at: Date.now() });
    previous.current = score;
  }, [score]);

  return change;
}
