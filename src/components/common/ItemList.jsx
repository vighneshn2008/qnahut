import { useState } from 'react';
import {
  Trash2,
  Pencil,
  ArrowUp,
  ArrowDown,
  Plus,
  Flag,
  Info as InfoIcon,
  Image as ImageIcon,
  Zap,
} from 'lucide-react';
import { PRESETS } from '../../live/presets.js';
import QuestionForm from './QuestionForm.jsx';
import Button from './Button.jsx';

function itemLabel(item) {
  if (item.type === 'round-header') return item.text || 'Round header';
  if (item.type === 'info') return item.text || 'Info slide';
  if (item.type === 'image-slide') return item.mediaLabel || 'Full-screen image';
  const preset = PRESETS[item.preset];
  if (preset) return item.text === preset.name ? preset.name : `${preset.name}: ${item.text}`;
  if (item.type === 'html') return item.text || 'HTML question';
  return item.text || `[${item.type}]`;
}

function ItemIcon({ item }) {
  if (item.type === 'round-header')
    return <Flag size={14} style={{ color: 'var(--color-accent-primary)' }} />;
  if (item.type === 'info')
    return <InfoIcon size={14} style={{ color: 'var(--color-accent-primary)' }} />;
  if (item.type === 'image-slide')
    return <ImageIcon size={14} style={{ color: 'var(--color-accent-primary)' }} />;
  return null;
}

/**
 * Renders the full running order (questions + non-scored slides) with
 * add/edit/reorder/delete controls. Used inline in the setup wizard and
 * inside a modal mid-quiz — same component, same behaviour either way.
 */
export default function ItemList({ items, defaultTimer, onAdd, onUpdate, onDelete, onMove }) {
  const [editingId, setEditingId] = useState(null);
  const [adding, setAdding] = useState(false);

  const editingItem = items.find((q) => q.id === editingId);

  if (editingId) {
    return (
      <QuestionForm
        question={editingItem}
        defaultTimer={defaultTimer}
        onSave={(item) => {
          onUpdate(editingId, item);
          setEditingId(null);
        }}
        onCancel={() => setEditingId(null)}
      />
    );
  }

  if (adding) {
    return (
      <QuestionForm
        defaultTimer={defaultTimer}
        onSave={(item) => {
          onAdd(item);
          setAdding(false);
        }}
        onCancel={() => setAdding(false)}
      />
    );
  }

  return (
    <div className="stack gap-md">
      {items.length === 0 && <p>Nothing here yet. Add a question, a round title or a picture.</p>}

      <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
        Add a question or slide
      </Button>

      <ol className="order-list">
        {items.map((item, index) => (
          <li key={item.id} className={item.isSlide ? 'is-slide' : ''}>
            <span className="order-number">{index + 1}</span>
            <ItemIcon item={item} />
            <span className="grow">{itemLabel(item)}</span>
            {item.tiebreaker && (
              <span className="order-note">
                <Zap size={13} aria-hidden="true" /> Tiebreaker
              </span>
            )}
            {!item.isSlide && <span className="order-note">{item.pointsCorrect} points</span>}
            <Button
              variant="ghost"
              className="btn-icon"
              onClick={() => onMove(item.id, -1)}
              aria-label="Move up"
            >
              <ArrowUp size={14} />
            </Button>
            <Button
              variant="ghost"
              className="btn-icon"
              onClick={() => onMove(item.id, 1)}
              aria-label="Move down"
            >
              <ArrowDown size={14} />
            </Button>
            <Button
              variant="ghost"
              className="btn-icon"
              onClick={() => setEditingId(item.id)}
              aria-label="Edit"
            >
              <Pencil size={14} />
            </Button>
            <Button
              variant="ghost"
              className="btn-icon"
              onClick={() => {
                if (window.confirm(`Delete "${itemLabel(item)}"?`)) onDelete(item.id);
              }}
              aria-label="Delete"
            >
              <Trash2 size={14} />
            </Button>
          </li>
        ))}
      </ol>
    </div>
  );
}
