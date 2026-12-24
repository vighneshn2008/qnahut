import { questionDuration } from '../../state/quizReducer.js';

/** How much time the question has left. */
export default function TimeBar({ quiz }) {
  const { remaining, running } = quiz.timer;
  const left = Math.min(1, remaining / questionDuration(quiz));
  return (
    <div
      className={`time-bar ${running ? 'is-running' : ''} ${remaining <= 5 ? 'is-critical' : ''}`}
      aria-hidden="true"
    >
      <span style={{ width: `${left * 100}%` }} />
    </div>
  );
}
