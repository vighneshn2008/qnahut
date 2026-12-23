import { memo } from 'react';
import { Pencil } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import SlideRail from '../builder/SlideRail.jsx';
import Button from '../common/Button.jsx';

const Rail = memo(SlideRail);

/** The running order down the side of the desk. A click puts a slide on screen. */
export default function DeskRail({ onEdit }) {
  const { quiz, gotoQuestionById, moveQuestion } = useQuiz();
  const currentId = quiz.questions[quiz.currentQuestionIndex]?.id;
  return (
    <aside className="desk-rail" aria-label="Slides">
      <Rail
        isLive
        items={quiz.questions}
        selectedId={currentId}
        currentId={currentId}
        onSelect={gotoQuestionById}
        onMove={moveQuestion}
      />
      <Button variant="ghost" icon={Pencil} block onClick={onEdit}>
        Edit questions
      </Button>
    </aside>
  );
}
