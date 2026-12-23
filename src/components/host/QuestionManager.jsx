import { useQuiz } from '../../context/QuizContext.jsx';
import Modal from '../common/Modal.jsx';
import QuestionBuilder from '../builder/QuestionBuilder.jsx';

export default function QuestionManager({ onClose }) {
  const { quiz, addQuestion, updateQuestion, deleteQuestion, moveQuestion } = useQuiz();

  return (
    <Modal title="Questions" onClose={onClose} width={1500} className="is-tall">
      <QuestionBuilder
        items={quiz.questions}
        defaultTimer={quiz.modes.defaultTimer}
        currentId={quiz.questions[quiz.currentQuestionIndex]?.id}
        onAdd={addQuestion}
        onUpdate={updateQuestion}
        onDelete={deleteQuestion}
        onMove={moveQuestion}
      />
    </Modal>
  );
}
