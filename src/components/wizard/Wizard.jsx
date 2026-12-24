import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useDocument } from '../../context/DocumentContext.jsx';
import { clearDraftStart, createDraft } from '../../state/draft.js';
import { teamsProblem } from '../../utils/quizFactory.js';
import { useTheme } from '../../context/ThemeContext.jsx';
import Button from '../common/Button.jsx';
import StepBasics from './StepBasics.jsx';
import StepTeams from './StepTeams.jsx';
import StepQuestions from './StepQuestions.jsx';
import StepReview from './StepReview.jsx';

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
  const [draft, setDraft] = useState(createDraft);
  const [stepIndex, setStepIndex] = useState(0);
  const { openNew } = useDocument();
  const [busy, setBusy] = useState(false);
  const { theme } = useTheme();

  useEffect(clearDraftStart, []);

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
    setBusy(true);
    window.sessionStorage.setItem(`qnahut:host-auth:${draft.id}`, 'true');
    openNew({
      ...draft,
      // Whatever theme is on screen now, including changes made after an import.
      theme,
      timer: { remaining: draft.modes.defaultTimer, running: false, endsAt: null },
    });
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
              <span>
                {index < stepIndex ? (
                  <Check size={17} strokeWidth={3} aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              {step.label}
            </button>
          </li>
        ))}
      </ol>

      <div key={stepIndex} className="panel wizard-panel view-fade-in">
        <h1 className="page-title">{isLast && problem ? 'Almost there' : title}</h1>
        <Component draft={draft} updateDraft={updateDraft} isReady={!problem} />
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
            disabled={busy || Boolean(problem)}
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
