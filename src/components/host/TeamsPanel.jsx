import { useState } from 'react';
import { useConfirm } from '../../context/DialogContext.jsx';
import { useQuiz } from '../../context/QuizContext.jsx';
import { hasDuplicateTeamIdentifiers } from '../../utils/quizFactory.js';
import Modal from '../common/Modal.jsx';
import TeamEditor from '../common/TeamEditor.jsx';

export default function TeamsPanel({ onClose }) {
  const { quiz, updateTeams } = useQuiz();
  const confirm = useConfirm();
  const [error, setError] = useState('');

  /** Refuses a code or email that would let two teams join as one. */
  function handleChange(teams) {
    if (hasDuplicateTeamIdentifiers(teams)) {
      setError('Another team already uses that code or email.');
      return false;
    }
    setError('');
    updateTeams(teams);
    return true;
  }

  async function handleRemove(team) {
    const options = { text: 'Its score will be lost.', yes: 'Remove', danger: true };
    if (!(await confirm(`Remove ${team.name}?`, options))) return;
    updateTeams(quiz.teams.filter((other) => other.id !== team.id));
  }

  return (
    <Modal title="Teams" onClose={onClose} width={860}>
      {error && (
        <p role="alert" className="form-error" style={{ marginBottom: 12 }}>
          {error}
        </p>
      )}
      <TeamEditor teams={quiz.teams} onChange={handleChange} onRemove={handleRemove} showStatus />
    </Modal>
  );
}
