import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { playSound } from '../../utils/sound.js';
import Slide from '../builder/Slide.jsx';
import TeamStage from '../stage/TeamStage.jsx';

const TEAMS = ['Team 1', 'Team 2', 'Team 3'].map((name, look) => ({
  id: name,
  name,
  look,
  connected: true,
  buzzed: false,
}));
const PLAYER = TEAMS[1].id;
/* In milliseconds after the press. */
const ANSWERS = 1700;
const RESTS = 4400;

/**
 * The big screen in small, with the theme's own stage behind the question. `play` runs a
 * whole buzz with a right answer on it, and `celebrate` only throws the confetti.
 */
export default forwardRef(function StagePreview({ item, entrance }, ref) {
  const boardRef = useRef(null);
  const timersRef = useRef([]);
  // Undefined while it starts, and null on a device that can't show it.
  const [stage, setStage] = useState();
  const [moment, setMoment] = useState('');
  const [score, setScore] = useState(30);
  const buzzed = moment === 'buzz';
  const teams = useMemo(
    () =>
      TEAMS.map((team, i) =>
        team.id === PLAYER ? { ...team, score, buzzed } : { ...team, score: 40 - i * 10 },
      ),
    [score, buzzed],
  );

  useEffect(() => {
    if (!stage) return undefined;
    stage.setBoard(boardRef.current, 'question');
    stage.setClock(0.7);
    return () => stage.setBoard(null);
  }, [stage]);

  const stopTimers = () => timersRef.current.splice(0).forEach(window.clearTimeout);
  useEffect(() => stopTimers, []);

  useImperativeHandle(ref, () => ({
    play() {
      stopTimers();
      setMoment('buzz');
      timersRef.current = [
        window.setTimeout(() => {
          setMoment('right');
          setScore((points) => points + 10);
          stage?.right(PLAYER);
          playSound('correct');
        }, ANSWERS),
        window.setTimeout(() => setMoment(''), RESTS),
      ];
    },
    celebrate: () => stage?.right(PLAYER),
  }));

  if (stage === null)
    return (
      <div key={entrance} className="question-enter">
        <Slide item={item} number={1} />
      </div>
    );

  return (
    <div className={`mini-show ${stage ? 'is-3d' : ''}`}>
      <TeamStage teams={teams} share={0.4} focusId={moment ? PLAYER : null} onStage={setStage} />
      <div ref={boardRef} className={`mini-board ${moment ? 'is-away' : ''}`}>
        <div key={entrance} className="question-enter">
          <span className="mini-tag">Question 1</span>
          <p>{item.text}</p>
        </div>
      </div>
      {moment && (
        <div className="mini-caption" role="status">
          <span className="mini-tag">{moment === 'right' ? PLAYER : 'Buzzed first'}</span>
          <strong key={moment}>{moment === 'right' ? 'Correct!' : PLAYER}</strong>
        </div>
      )}
    </div>
  );
});
