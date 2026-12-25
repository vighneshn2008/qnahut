import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import Slide from '../builder/Slide.jsx';
import { itemContents, itemName } from '../builder/itemKinds.js';
import Button from '../common/Button.jsx';

/** Every slide with its answer, to look things up. Nothing in here changes the quiz. */
export default function RemoteSlides({ questions, currentId, onClose }) {
  const currentRef = useRef(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' });
    function handleKey(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  let count = 0;
  return (
    <div role="dialog" aria-modal="true" aria-label="All slides" className="remote-slides">
      <header>
        <div>
          <h2>All slides</h2>
          <p>Only you see this. The big screen stays as it is.</p>
        </div>
        <Button className="btn-icon" icon={X} iconSize={24} onClick={onClose} aria-label="Close" />
      </header>
      <ol>
        {questions.map((item) => {
          if (!item.isSlide) count += 1;
          const isCurrent = item.id === currentId;
          const contents = itemContents(item);
          return (
            <li
              key={item.id}
              ref={isCurrent ? currentRef : null}
              aria-current={isCurrent ? 'true' : undefined}
            >
              <Slide item={item} number={count} />
              <div className="remote-slide-words">
                <small>
                  {item.isSlide ? 'Slide' : `Question ${count}`}
                  {isCurrent && <strong>On screen</strong>}
                </small>
                <p>{itemName(item)}</p>
                {item.isSlide && item.body && <small>{item.body}</small>}
                {item.answer && <p className="remote-slide-answer">{item.answer}</p>}
                {contents.length > 0 && (
                  <details>
                    <summary>What’s in it</summary>
                    <ul>
                      {contents.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
