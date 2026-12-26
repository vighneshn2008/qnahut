import { useEffect, useRef } from 'react';
import { squareName } from '../../../server/tables.js';
import { playSound } from '../../utils/sound.js';

// The last team gets its cheer before everybody is saluted.
const LAST_CHEER = 1500;

/** Few squares stand side by side, more of them in rows. */
const rowsFor = (count) => {
  if (count < 6) return 1;
  return count < 13 ? 2 : 3;
};

/**
 * The squares that are on the phones as well. One turns over when a team takes it, and
 * shows which table was behind it. `Board` is what the big screen writes on.
 */
export default function TablesView({ quiz, stage, Board }) {
  const { isOpen, count, picks } = quiz.tables;
  const picked = Object.keys(picks).length;
  const stageRef = useRef(stage);
  stageRef.current = stage;

  const pickedRef = useRef(picked);
  useEffect(() => {
    if (picked > pickedRef.current) playSound('place', 3);
    pickedRef.current = picked;
  }, [picked]);

  // Not when the big screen is opened later on.
  const wasOpenRef = useRef(isOpen);
  useEffect(() => {
    if (isOpen || !wasOpenRef.current) return undefined;
    const timeout = window.setTimeout(() => {
      playSound('salute');
      stageRef.current?.salute();
    }, LAST_CHEER);
    return () => window.clearTimeout(timeout);
  }, [isOpen]);

  const behind = new Map(Object.entries(picks).map(([id, pick]) => [pick.square, { id, ...pick }]));
  const rows = rowsFor(count);
  return (
    <Board className="show-tables">
      <h1 role="status">{isOpen ? 'Pick a square on your phone' : 'Everybody has a table!'}</h1>
      <ol
        className={rows > 1 ? 'is-many' : ''}
        style={{ '--rows': rows, '--columns': Math.ceil(count / rows) }}
      >
        {Array.from({ length: count }, (_, square) => {
          const pick = behind.get(square);
          const team = pick && quiz.teams.find(({ id }) => id === pick.id);
          return team ? (
            <li key={`${square}-taken`} className="is-taken">
              <span>Table {pick.table + 1}</span>
              <strong>{team.name}</strong>
            </li>
          ) : (
            <li key={square}>{squareName(square)}</li>
          );
        })}
      </ol>
    </Board>
  );
}
