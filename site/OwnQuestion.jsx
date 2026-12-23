import { useState } from 'react';
import { ArrowRight, Eye, RotateCcw } from 'lucide-react';
import Button from '../src/components/common/Button.jsx';
import { Rise, RisingTitle } from '../src/components/common/Rise.jsx';

// The example from docs/html-questions.md.
const HINTS = [
  ['It sleeps standing up', 30],
  ['It has a very long neck', 20],
  ['It is the tallest animal alive', 10],
];
const ANSWER = 'Giraffe';

/** A question type of your own: its HTML beside what the room sees, one hint at a time. */
export default function OwnQuestion({ guide }) {
  // How many hints are out. One more than there are hints is the answer.
  const [step, setStep] = useState(1);
  const isAnswered = step > HINTS.length;
  const lastHint = step === HINTS.length;

  return (
    <section className="site-band site-own" id="customize" aria-labelledby="own-question-title">
      <div className="own-question">
        <div className="own-board">
          <h3>Which animal is this?</h3>
          <ol aria-live="polite">
            {HINTS.map(([hint, points], index) => (
              <li
                key={hint}
                className={index === step - 1 ? 'is-now' : index < step ? 'is-out' : ''}
              >
                <span>{index < step ? hint : 'Hint'}</span>
                <b>{points}</b>
              </li>
            ))}
          </ol>
          <div className="own-controls">
            {isAnswered ? (
              <>
                <strong>{ANSWER}</strong>
                <Button icon={RotateCcw} onClick={() => setStep(1)}>
                  Again
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                icon={lastHint ? Eye : undefined}
                onClick={() => setStep(step + 1)}
              >
                {lastHint ? 'Show answer' : 'Next hint'}
              </Button>
            )}
          </div>
        </div>
        <pre aria-label="The HTML of this question">
          <code>
            {HINTS.map(([hint, points], index) => (
              <span key={hint} className={index === step - 1 ? 'is-now' : undefined}>
                {`<p data-step="${index + 1}" data-points="${points}">\n  ${hint}</p>`}
              </span>
            ))}
            <span className={isAnswered ? 'is-now' : undefined}>
              {`<h1 data-answer>${ANSWER}</h1>`}
            </span>
          </code>
        </pre>
      </div>
      <div>
        <RisingTitle id="own-question-title">Want a question nobody has seen?</RisingTitle>
        <Rise turn={2}>
          Build your own type in HTML, with hints, falling points and buttons only you can see. Not
          a coder? Pick a ready-made game such as Connect or Rapid fire and fill in the boxes.
        </Rise>
        <a className="btn btn-big" href={guide}>
          Read the question guide <ArrowRight size={18} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
