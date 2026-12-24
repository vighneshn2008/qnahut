import { useEffect, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Slide from './Slide.jsx';
import { itemName, itemProblem } from './itemKinds.js';

const NARROW = '(max-width: 900px)';
// M picks a slide up and puts it down; Enter stays an ordinary click.
const KEYS = { start: ['KeyM'], cancel: ['Escape'], end: ['KeyM', 'Enter'] };
const SPOKEN = {
  draggable:
    'To move this slide, press M. Then use the arrow keys, and press M again to put it down, or Escape to leave it where it was.',
};

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches);
  useEffect(() => {
    const query = window.matchMedia(NARROW);
    const update = () => setNarrow(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return narrow;
}

/**
 * Every slide as a small picture. Drag one to change the order.
 *
 * On the desk (`isLive`) a click puts the slide on the big screen, so the arrow
 * keys only move the focus, and M and Delete do nothing.
 */
export default function SlideRail({
  items,
  selectedId,
  currentId,
  onSelect,
  onMove,
  onRemove,
  onDuplicate,
  isLive = false,
}) {
  const [draggedId, setDraggedId] = useState(null);
  const narrow = useNarrow();
  const listRef = useRef(null);
  const keyboard = useSensor(KeyboardSensor, {
    coordinateGetter: sortableKeyboardCoordinates,
    keyboardCodes: KEYS,
  });
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short hold, so that a swipe still scrolls the list.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    isLive ? null : keyboard,
  );

  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selectedId, items.length]);

  let count = 0;
  const numbers = items.map((item) => (item.isSlide ? null : (count += 1)));
  const dragged = items.findIndex((item) => item.id === draggedId);

  function handleKeyDown(event, item) {
    if (draggedId) return;
    const by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
    if (by) {
      event.preventDefault();
      const next = items[items.indexOf(item) + by];
      if (!next) return;
      if (!isLive) onSelect(next.id);
      listRef.current?.querySelector(`[data-id="${next.id}"]`)?.focus();
    } else if (isLive) {
      return;
    } else if (event.key === 'Delete') {
      onRemove(item);
    } else if (event.key.toLowerCase() === 'd' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      onDuplicate(item);
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{ screenReaderInstructions: SPOKEN }}
      onDragStart={({ active }) => setDraggedId(active.id)}
      onDragCancel={() => setDraggedId(null)}
      onDragEnd={({ active, over }) => {
        setDraggedId(null);
        if (!over || over.id === active.id) return;
        onMove(
          active.id,
          items.findIndex((item) => item.id === over.id),
        );
      }}
    >
      <SortableContext
        items={items}
        strategy={narrow ? horizontalListSortingStrategy : verticalListSortingStrategy}
      >
        <ol className="rail" ref={listRef}>
          {items.map((item, index) => (
            <Thumbnail
              key={item.id}
              item={item}
              number={numbers[index]}
              isSelected={item.id === selectedId}
              isCurrent={item.id === currentId}
              isLive={isLive}
              onSelect={onSelect}
              onKeyDown={handleKeyDown}
            />
          ))}
        </ol>
      </SortableContext>
      <DragOverlay>
        {dragged >= 0 && (
          <div className="thumb is-lifted">
            <Slide item={items[dragged]} number={numbers[dragged]} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function Thumbnail({ item, number, isSelected, isCurrent, isLive, onSelect, onKeyDown }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const unfinished = itemProblem(item);
  return (
    <li
      ref={setNodeRef}
      className={isDragging ? 'is-dragging' : ''}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <span className="rail-number" aria-hidden="true">
        {number}
      </span>
      <button
        type="button"
        className="thumb"
        {...attributes}
        {...listeners}
        data-id={item.id}
        aria-current={isSelected}
        aria-label={`${number ? `Question ${number}: ` : ''}${itemName(item)}${unfinished ? '. Not finished' : ''}`}
        onClick={(event) => {
          onSelect(item.id);
          // The next key is for the quiz again, not for this slide.
          if (isLive && event.detail > 0) event.currentTarget.blur();
        }}
        onKeyDown={(event) => {
          listeners.onKeyDown?.(event);
          if (!event.defaultPrevented) onKeyDown(event, item);
        }}
      >
        <Slide item={item} number={number} />
        {(unfinished || isCurrent || item.tiebreaker) && (
          <span className={`thumb-note ${isCurrent ? 'is-live' : ''}`}>
            {isCurrent ? 'On screen' : unfinished ? 'Not finished' : 'Tiebreaker'}
          </span>
        )}
      </button>
    </li>
  );
}
