import { Check, X } from 'lucide-react';
import { isPouncing } from '../../../server/buzzer.js';
import { useQuiz } from '../../context/QuizContext.jsx';
import { currentPoints } from '../../state/live.js';
import { signed } from '../../utils/format.js';
import Button from './Button.jsx';

/**
 * Right, partly right and Wrong for a team, worth what the question gives it at this
 * moment. `isWordy` writes out what each button does, where there is room for it.
 */
export default function ScoreButtons({ teamId, isWordy = false }) {
  const { quiz, applyScore } = useQuiz();
  const question = quiz.questions[quiz.currentQuestionIndex];
  if (!question || question.isSlide || isPouncing(quiz)) return null;
  const { right, partial, wrong, canBeWrong } = currentPoints(quiz, teamId);

  const buttons = [
    { label: 'correct', name: 'Right', points: right, look: 'btn-right', icon: Check },
    question.allowPartial && { label: 'partial', name: 'Partly', points: partial },
    canBeWrong && { label: 'wrong', name: 'Wrong', points: wrong, look: 'btn-wrong', icon: X },
  ].filter(Boolean);

  return (
    <span className="score-buttons">
      {buttons.map(({ label, name, points, look, icon }) => {
        const worth = points === 0 && label === 'wrong' ? '' : signed(points);
        return (
          <Button
            key={label}
            className={look}
            icon={isWordy ? icon : undefined}
            iconSize={19}
            disabled={!teamId}
            aria-label={`${name}${worth && `, ${worth}`}`}
            title={isWordy ? undefined : name}
            onClick={() => applyScore(teamId, points, label)}
          >
            {isWordy ? `${name} ${worth}` : worth || name}
          </Button>
        );
      })}
    </span>
  );
}
