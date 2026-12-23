import { useState } from 'react';
import { Check, Copy, FolderOpen } from 'lucide-react';
import { QUIZ_PROMPT } from '../../data/quizPrompt.js';
import { importQuizPackage } from '../../utils/quizPackage.js';
import { quizInText } from '../../utils/writtenQuiz.js';
import Button from '../common/Button.jsx';
import Modal from '../common/Modal.jsx';

/** Turns a PowerPoint into a quiz with whichever AI chat the person already uses. */
export default function FromSlides({ onClose, onOpenFile, onQuiz }) {
  const [copied, setCopied] = useState(false);
  const [pasted, setPasted] = useState('');
  const [problem, setProblem] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(QUIZ_PROMPT);
      setCopied(true);
    } catch {
      setProblem('This browser did not allow copying.');
    }
  }

  async function make() {
    try {
      const file = new File([JSON.stringify(quizInText(pasted))], 'quiz.json');
      const { quiz, theme } = await importQuizPackage(file);
      onQuiz({ ...quiz, name: quiz.name || 'My quiz', theme });
    } catch (error) {
      setProblem(error.message);
    }
  }

  return (
    <Modal title="Make a quiz from a PPT" onClose={onClose} width={600}>
      <ol className="from-slides">
        <li>
          <p>Copy the request for the AI.</p>
          <Button variant="primary" icon={copied ? Check : Copy} onClick={copy}>
            {copied ? 'Copied' : 'Copy the request'}
          </Button>
        </li>
        <li>
          <p>Paste it into any AI chat, such as Claude or ChatGPT, and attach your PPT.</p>
        </li>
        <li>
          <p>If the AI gives you a file, open it. If it answers with text, paste all of it here.</p>
          <textarea
            className="textarea mono"
            rows={4}
            aria-label="The AI’s answer"
            placeholder="Paste the AI’s answer"
            value={pasted}
            onChange={(event) => {
              setPasted(event.target.value);
              setProblem('');
            }}
          />
          <div className="row gap-sm wrap">
            <Button
              variant={pasted.trim() ? 'primary' : undefined}
              disabled={!pasted.trim()}
              onClick={make}
            >
              Make the quiz
            </Button>
            <Button icon={FolderOpen} onClick={onOpenFile}>
              Open a file
            </Button>
          </div>
        </li>
      </ol>
      {problem && (
        <p role="alert" className="landing-error">
          {problem}
        </p>
      )}
    </Modal>
  );
}
