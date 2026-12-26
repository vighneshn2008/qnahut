import { useEffect, useRef } from 'react';
import { ChevronLeft, CornerUpRight } from 'lucide-react';
import Slide from '../builder/Slide.jsx';
import { itemContents, itemName } from '../builder/itemKinds.js';
import Button from '../common/Button.jsx';

/**
 * Every slide with its answer, to look things up. The quiz only changes when `onGo` is
 * asked to put one of them on the big screen.
 */
export default function RemoteSlides({ questions, currentId, onGo, onClose }) {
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
    <main className="remote-slides">
      <h1>All slides</h1>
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
                {!isCurrent && (
                  <Button
                    icon={CornerUpRight}
                    onClick={() => onGo(item.id)}
                    aria-label={`Go to this slide: ${itemName(item)}`}
                  >
                    Go to this slide
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <footer>
        <Button variant="primary" block icon={ChevronLeft} iconSize={24} onClick={onClose}>
          Back to the remote
        </Button>
      </footer>
    </main>
  );
}
