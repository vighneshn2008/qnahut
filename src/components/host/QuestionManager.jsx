import { useQuiz } from '../../context/QuizContext.jsx';
import Modal from '../common/Modal.jsx';
import QuestionBuilder from '../builder/QuestionBuilder.jsx';

export default function QuestionManager({ onClose }) {
  const { quiz, addQuestion, updateQuestion, updateAllQuestions, deleteQuestion, moveQuestion } =
    useQuiz();

  return (
    <Modal title="Questions" onClose={onClose} width={1500} className="is-tall">
      <QuestionBuilder
        items={quiz.questions}
        modes={quiz.modes}
        currentId={quiz.questions[quiz.currentQuestionIndex]?.id}
        onAdd={addQuestion}
        onUpdate={updateQuestion}
        onUpdateAll={updateAllQuestions}
        onDelete={deleteQuestion}
        onMove={moveQuestion}
      />
    </Modal>
  );
}
