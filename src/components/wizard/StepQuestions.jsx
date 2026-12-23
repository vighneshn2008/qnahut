import { insertItem, moveItem } from '../../state/runningOrder.js';
import QuestionBuilder from '../builder/QuestionBuilder.jsx';

export default function StepQuestions({ draft, updateDraft }) {
  // From the latest draft: a slide saves itself while the next one is being added.
  const change = (edit) => updateDraft((now) => ({ questions: edit(now.questions) }));

  return (
    <QuestionBuilder
      items={draft.questions}
      modes={draft.modes}
      onAdd={(item, index) => change((items) => insertItem(items, item, index))}
      onUpdate={(id, patch) =>
        change((items) => items.map((item) => (item.id === id ? { ...item, ...patch } : item)))
      }
      onUpdateAll={(patch) =>
        change((items) => items.map((item) => (item.isSlide ? item : { ...item, ...patch })))
      }
      onDelete={(id) => change((items) => items.filter((item) => item.id !== id))}
      onMove={(id, to) => change((items) => moveItem(items, id, to))}
    />
  );
}
