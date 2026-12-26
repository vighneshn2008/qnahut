import { useQuiz } from '../../context/QuizContext.jsx';

/** While teams pick their tables: who still has to, and what happens if they don't. */
export default function TablesNote() {
  const { quiz } = useQuiz();
  const { tables, teams, projectorView } = quiz;
  if (projectorView !== 'intro' || !tables?.isOpen) return null;
  const waiting = teams.filter((team) => !Object.hasOwn(tables.picks, team.id));
  const names = waiting.slice(0, 3).map(({ name }) => name);
  if (waiting.length > 3) names.push(`${waiting.length - 3} more`);
  return (
    <p className="tables-note" role="status">
      <strong>Teams are picking their tables.</strong> Still to go: {names.join(', ')}. If you move
      on, they get what’s left.
    </p>
  );
}
