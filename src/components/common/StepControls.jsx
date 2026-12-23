import { ChevronRight, Undo2 } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { currentPoints, liveOf } from '../../state/live.js';
import Button from './Button.jsx';

/** "Next clue" for questions that open up step by step; nothing for the rest. */
export default function StepControls() {
  const { quiz, stepLive } = useQuiz();
  const { step, steps, stepName, points } = liveOf(quiz);
  if (steps < 2) return null;
  const name = (stepName || 'hint').toLowerCase();

  return (
    <div className="step-controls">
      <p>
        <strong>
          {name[0].toUpperCase() + name.slice(1)} {step} of {steps}
        </strong>
        {points && <span>Worth {currentPoints(quiz).right} points</span>}
      </p>
      <Button
        variant="ghost"
        className="btn-icon"
        icon={Undo2}
        onClick={() => stepLive(-1)}
        disabled={step === 1}
        aria-label={`Go back one ${name}`}
        title={`Go back one ${name}`}
      />
      <Button variant="primary" onClick={() => stepLive(1)} disabled={step === steps}>
        Next {name} <ChevronRight size={17} aria-hidden="true" />
      </Button>
    </div>
  );
}
