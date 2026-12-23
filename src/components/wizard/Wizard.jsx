import { useEffect, useState } from 'react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import { createEmptyQuiz, createTeam, teamsProblem } from '../../utils/quizFactory.js';
import { useTheme } from '../../context/ThemeContext.jsx';
import { clearPendingImportedQuiz, getPendingImportedQuiz } from '../../utils/quizPackage.js';
import Button from '../common/Button.jsx';
import StepBasics from './StepBasics.jsx';
import StepTeams from './StepTeams.jsx';
import StepQuestions from './StepQuestions.jsx';
import StepReview from './StepReview.jsx';

function readInitialDraft() {
  try {
    const pending = getPendingImportedQuiz();
    if (pending) {
      return {
        ...createEmptyQuiz(),
        ...pending,
        teams:
          Array.isArray(pending.teams) && pending.teams.length > 0
            ? pending.teams
            : [createTeam('Team 1'), createTeam('Team 2')],
        timer: pending.timer || {
          remaining: pending.modes?.defaultTimer || 30,
          running: false,
        },
        buzzer: pending.buzzer || { locked: false, order: [], answers: {} },
      };
    }
    const raw = sessionStorage.getItem('qnahut:import-draft');
    if (!raw) return createEmptyQuiz();
    const imported = JSON.parse(raw);
    const next = {
      ...createEmptyQuiz(),
      ...imported,
      teams:
        Array.isArray(imported.teams) && imported.teams.length > 0
          ? imported.teams
          : [createTeam('Team 1'), createTeam('Team 2')],
      timer: imported.timer || { remaining: imported.modes?.defaultTimer || 30, running: false },
      buzzer: imported.buzzer || { locked: false, order: [], answers: {} },
    };
    return next;
  } catch {
    return createEmptyQuiz();
  }
}

const STEPS = [
  { key: 'basics', label: 'Basics', title: 'Name your quiz', Component: StepBasics },
  { key: 'teams', label: 'Teams', title: 'Who is playing?', Component: StepTeams },
  {
    key: 'questions',
    label: 'Questions',
    title: 'Add your questions',
    Component: StepQuestions,
    wide: true,
  },
  { key: 'review', label: 'Ready', title: 'Ready to go', Component: StepReview },
];

export default function Wizard() {
  const [draft, setDraft] = useState(readInitialDraft);
  const [stepIndex, setStepIndex] = useState(0);
  const { loadQuiz } = useQuiz();
  const { setView } = useNavigation();
  const { theme } = useTheme();

  useEffect(() => {
    clearPendingImportedQuiz();
    sessionStorage.removeItem('qnahut:import-draft');
  }, []);

  function updateDraft(patch) {
    setDraft((prev) => ({ ...prev, ...(typeof patch === 'function' ? patch(prev) : patch) }));
  }

  const { Component, title, wide } = STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STEPS.length - 1;
  const hasBasics = draft.name.trim().length > 0 && draft.hostPassword.trim().length > 0;
  const problem = hasBasics
    ? teamsProblem(draft.teams)
    : 'Add a quiz name and a host password in Basics.';
  const canProceed = stepIndex === 0 ? hasBasics : true;

  function handleCreate() {
    sessionStorage.removeItem('qnahut:import-draft');
    window.sessionStorage.setItem(`qnahut:host-auth:${draft.id}`, 'true');
    loadQuiz({
      ...draft,
      // Whatever theme is on screen now, including changes made after an import.
      theme,
      timer: { remaining: draft.modes.defaultTimer, running: false, endsAt: null },
    });
    setView(VIEWS.HOST);
  }

  return (
    <main className={`wizard ${wide ? 'is-wide' : ''}`}>
      <ol className="wizard-steps">
        {STEPS.map((step, index) => (
          <li key={step.key}>
            <button
              type="button"
              onClick={() => setStepIndex(index)}
              className={index === stepIndex ? 'is-active' : index < stepIndex ? 'is-done' : ''}
              aria-current={index === stepIndex ? 'step' : undefined}
            >
              <span>{index + 1}</span>
              {step.label}
            </button>
          </li>
        ))}
      </ol>

      <div key={stepIndex} className="panel wizard-panel view-fade-in">
        <h1 className="page-title">{isLast && problem ? 'Almost there' : title}</h1>
        <Component draft={draft} updateDraft={updateDraft} />
        {isLast && problem && (
          <p role="alert" className="form-error" style={{ marginTop: 16 }}>
            {problem}
          </p>
        )}
      </div>

      <div className="wizard-nav">
        <Button
          variant="ghost"
          onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
          disabled={isFirst}
        >
          Back
        </Button>
        {isLast ? (
          <Button
            variant="primary"
            className="btn-big"
            onClick={handleCreate}
            disabled={Boolean(problem)}
          >
            Create quiz
          </Button>
        ) : (
          <Button
            variant="primary"
            className="btn-big"
            onClick={() => setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))}
            disabled={!canProceed}
          >
            Next
          </Button>
        )}
      </div>
    </main>
  );
}
