import { useEffect, useRef, useState } from 'react';
import { Copy, Plus, Trash2, X } from 'lucide-react';
import { useConfirm } from '../../context/DialogContext.jsx';
import { roundAt } from '../../state/runningOrder.js';
import { uid } from '../../utils/id.js';
import Button from '../common/Button.jsx';
import SlideEditor from './SlideEditor.jsx';
import SlideRail from './SlideRail.jsx';
import { KIND_GROUPS, createItem, itemName, itemProblem } from './itemKinds.js';

/**
 * Where questions are written, laid out like a slide program: every slide down
 * the side, the chosen one in the middle, its settings beside it. Changes are
 * saved as they are typed. Setup and the quiz master's desk both use it.
 */
export default function QuestionBuilder({
  items,
  modes,
  currentId = null,
  onAdd,
  onUpdate,
  onUpdateAll,
  onDelete,
  onMove,
}) {
  const [selectedId, setSelectedId] = useState(currentId || items[0]?.id);
  const confirm = useConfirm();
  const [choosing, setChoosing] = useState(false);
  const found = items.findIndex((item) => item.id === selectedId);
  const index = found < 0 ? 0 : found;
  const selected = items[index];
  const showsGallery = choosing || !selected;

  function insert(item, at) {
    onAdd(item, at);
    setSelectedId(item.id);
    setChoosing(false);
  }

  function add(key) {
    const at = selected ? index + 1 : 0;
    // A new question plays by the same rules as the one before it.
    const before = items.slice(0, at).findLast((item) => !item.isSlide);
    const rules = { timer: before?.timer || modes.defaultTimer, modes: before?.modes };
    insert(createItem(key, { ...roundAt(items, at), ...rules }), at);
  }

  function select(id) {
    setSelectedId(id);
    setChoosing(false);
  }

  async function remove(item) {
    const at = items.indexOf(item);
    // Something still empty isn't worth a question.
    const isWritten = !itemProblem(item);
    const question = `Delete “${itemName(item)}”?`;
    if (isWritten && !(await confirm(question, { yes: 'Delete', danger: true }))) return;
    setSelectedId((items[at + 1] || items[at - 1])?.id);
    onDelete(item.id);
  }

  const duplicate = (item) => insert({ ...item, id: uid('q') }, items.indexOf(item) + 1);

  return (
    <div className="builder">
      <aside className="builder-side">
        <Button variant="primary" icon={Plus} block onClick={() => setChoosing(true)}>
          New slide
        </Button>
        <SlideRail
          items={items}
          selectedId={showsGallery ? null : selected.id}
          currentId={currentId}
          onSelect={select}
          onMove={onMove}
          onRemove={remove}
          onDuplicate={duplicate}
        />
      </aside>

      {showsGallery ? (
        <Gallery onPick={add} onClose={selected && (() => setChoosing(false))} />
      ) : (
        <SlideEditor
          key={selected.id}
          item={selected}
          number={items.slice(0, index + 1).filter((item) => !item.isSlide).length}
          modes={modes}
          onUpdate={onUpdate}
          onUpdateAll={onUpdateAll}
          actions={
            <>
              <Button variant="ghost" icon={Copy} onClick={() => duplicate(selected)}>
                Duplicate
              </Button>
              <Button variant="ghost" icon={Trash2} onClick={() => remove(selected)}>
                Delete
              </Button>
            </>
          }
        />
      )}
    </div>
  );
}

function Gallery({ onPick, onClose }) {
  const headingRef = useRef(null);
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <section
      className="builder-gallery"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !onClose) return;
        event.preventDefault();
        onClose();
      }}
    >
      <header>
        <h2 ref={headingRef} tabIndex={-1}>
          What do you want to add?
        </h2>
        {onClose && (
          <Button variant="ghost" className="btn-icon" onClick={onClose} aria-label="Cancel">
            <X size={20} aria-hidden="true" />
          </Button>
        )}
      </header>
      {KIND_GROUPS.map(({ label, kinds }) => (
        <div key={label} role="group" aria-label={label}>
          <h3>{label}</h3>
          <div className="kind-grid">
            {kinds.map(({ key, name, about, icon: Icon }) => (
              <button key={key} type="button" className="kind" onClick={() => onPick(key)}>
                <Icon size={24} aria-hidden="true" />
                <strong>{name}</strong>
                {about && <span>{about}</span>}
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
