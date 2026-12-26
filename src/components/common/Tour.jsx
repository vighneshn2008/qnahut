import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import Button from './Button.jsx';

const AROUND = 8;
const GAP = 16;

const clamp = (value, least, most) => Math.max(least, Math.min(value, most));

/** The box around everything that `selector` finds, or null. */
function boxOf(selector) {
  const boxes = [...document.querySelectorAll(selector)]
    .map((element) => element.getBoundingClientRect())
    .filter(({ width }) => width > 0);
  if (!boxes.length) return null;
  const left = Math.min(...boxes.map((box) => box.left)) - AROUND;
  const top = Math.min(...boxes.map((box) => box.top)) - AROUND;
  const right = Math.max(...boxes.map((box) => box.right)) + AROUND;
  const bottom = Math.max(...boxes.map((box) => box.bottom)) + AROUND;
  return { left, top, width: right - left, height: bottom - top };
}

/** Beside the lit part where there is room, or else at the foot of the page. */
function placeFor(box, { offsetWidth: width, offsetHeight: height }) {
  const { innerWidth, innerHeight } = window;
  const x = clamp(box.left + box.width / 2 - width / 2, GAP, innerWidth - width - GAP);
  const y = clamp(box.top, GAP, innerHeight - height - GAP);
  const right = box.left + box.width + GAP;
  const below = box.top + box.height + GAP;
  if (below + height + GAP <= innerHeight) return { left: x, top: below };
  if (right + width + GAP <= innerWidth) return { left: right, top: y };
  if (box.left - GAP * 2 >= width) return { left: box.left - GAP - width, top: y };
  if (box.top - GAP * 2 >= height) return { left: x, top: box.top - GAP - height };
  return { left: (innerWidth - width) / 2, top: innerHeight - height - GAP };
}

/**
 * Shows somebody around a page: one part is lit after the other, with a few words on what
 * it is for. `steps` are `{ at, title, text }`, where `at` finds the part. Parts that aren't
 * there are left out. `last` is the button on the last step, `[words, action]`.
 */
export default function Tour({ steps, last, onSkip }) {
  const [shown, setShown] = useState([]);
  const [index, setIndex] = useState(0);
  const [spot, setSpot] = useState(null);
  const cardRef = useRef(null);
  const step = shown[index];
  const isPlaced = spot !== null;
  const isLast = index === shown.length - 1;

  // Only now is the page around it there to look at.
  useLayoutEffect(() => setShown(steps.filter(({ at }) => boxOf(at))), [steps]);

  useLayoutEffect(() => {
    if (!step) return undefined;
    function look() {
      const box = boxOf(step.at);
      if (!box || !cardRef.current) return;
      const next = { box, card: placeFor(box, cardRef.current) };
      setSpot((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    }
    document.querySelector(step.at)?.scrollIntoView({ block: 'center', behavior: 'instant' });
    look();
    // The page can still move under it: pictures load, teams join, the window changes.
    const timer = window.setInterval(look, 200);
    window.addEventListener('resize', look);
    window.addEventListener('scroll', look, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', look);
      window.removeEventListener('scroll', look, true);
    };
  }, [step]);

  useEffect(() => cardRef.current?.querySelector('.btn-primary')?.focus(), [index, isPlaced]);

  const keysRef = useRef(null);
  keysRef.current = {
    Escape: onSkip,
    ArrowRight: () => !isLast && setIndex(index + 1),
    ArrowLeft: () => index > 0 && setIndex(index - 1),
  };
  useEffect(() => {
    function handleKey(event) {
      const action = keysRef.current[event.key];
      if (!action) return;
      event.preventDefault();
      action();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  if (!step) return null;
  return (
    <div className="tour">
      {spot && <div className="tour-light" style={spot.box} />}
      <section
        ref={cardRef}
        className="tour-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        style={spot ? spot.card : { visibility: 'hidden' }}
      >
        <h2 id="tour-title">{step.title}</h2>
        <p id="tour-text">{step.text}</p>
        <footer>
          <span className="tour-count">
            {index + 1} of {shown.length}
          </span>
          {!isLast && (
            <Button variant="ghost" onClick={onSkip}>
              Skip
            </Button>
          )}
          {index > 0 && (
            <Button className="btn-icon" onClick={() => setIndex(index - 1)} aria-label="Back">
              <ArrowLeft size={18} aria-hidden="true" />
            </Button>
          )}
          {isLast ? (
            <Button variant="primary" onClick={last[1]}>
              {last[0]}
            </Button>
          ) : (
            <Button variant="primary" onClick={() => setIndex(index + 1)}>
              Next <ArrowRight size={18} aria-hidden="true" />
            </Button>
          )}
        </footer>
      </section>
    </div>
  );
}
