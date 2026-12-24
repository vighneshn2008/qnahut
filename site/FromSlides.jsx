import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import Button from '../src/components/common/Button.jsx';
import { Pop, PopTitle } from '../src/components/common/Pop.jsx';
import { QUIZ_PROMPT } from '../src/data/quizPrompt.js';

/** The request that turns someone's PowerPoint into a quiz, ready to copy. */
export default function FromSlides() {
  const [label, setLabel] = useState('Copy the prompt');

  const copy = () =>
    navigator.clipboard.writeText(QUIZ_PROMPT).then(
      () => setLabel('Copied'),
      () => setLabel('Select the text to copy it'),
    );

  return (
    <section className="site-band site-slides" id="from-ppt" aria-labelledby="slides-title">
      <div>
        <PopTitle id="slides-title">Already have it in a PPT?</PopTitle>
        <ol>
          <Pop as="li">Copy this prompt.</Pop>
          <Pop as="li" turn={1}>
            Paste it into any AI chat, such as Claude or ChatGPT, and attach your PPT.
          </Pop>
          <Pop as="li" turn={2}>
            In QNAHUT, choose <strong>From PPT</strong> and paste the answer, or open the file it
            made.
          </Pop>
        </ol>
        <p>
          You get every question, answer, round and point, and a theme to match. Check the answers
          before the night: an AI can be wrong.
        </p>
      </div>
      <div className="slides-prompt led">
        <pre tabIndex={0} aria-label="The prompt">
          {QUIZ_PROMPT}
        </pre>
        <Button
          variant="primary"
          className="btn-big"
          icon={label === 'Copied' ? Check : Copy}
          iconSize={20}
          onClick={copy}
        >
          <span aria-live="polite">{label}</span>
        </Button>
      </div>
    </section>
  );
}
