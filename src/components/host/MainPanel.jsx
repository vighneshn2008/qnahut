import { useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  Flag,
  Image as ImageIcon,
  Info as InfoIcon,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Video,
  Zap,
} from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { questionDuration } from '../../state/quizReducer.js';
import { formatTime } from '../../utils/format.js';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';
import HtmlBlock from '../common/HtmlBlock.jsx';
import LiveFrame from '../common/LiveFrame.jsx';
import StepControls from '../common/StepControls.jsx';
import { usesFrame } from '../../live/frameDocument.js';

const FULLSCREEN_TYPES = ['image', 'video', 'image-only', 'video-only', 'html'];

export default function MainPanel({ onManageQuestions }) {
  const {
    quiz,
    timerStart,
    timerPause,
    timerReset,
    nextQuestion,
    prevQuestion,
    revealProjectorQuestion,
    setProjectorView,
    updateQuestion,
  } = useQuiz();
  const { questions, currentQuestionIndex: index, timer } = quiz;
  const question = questions[index];

  if (!question) {
    return (
      <Panel>
        <h2 className="host-question">No questions yet</h2>
        <p style={{ margin: '10px 0 18px' }}>Add your first question to start.</p>
        <Button variant="primary" onClick={onManageQuestions}>
          Add questions
        </Button>
      </Panel>
    );
  }

  const { isSlide } = question;
  const critical = timer.remaining <= 5;
  const part = Math.min(1, timer.remaining / questionDuration(quiz));
  const waitsForReveal =
    quiz.modes.hideQuestionAfterBuzz === true &&
    quiz.buzzer.order.length > 0 &&
    quiz.projectorQuestionRevealed !== true;
  const showingAnswer = quiz.projectorView === 'answer';

  return (
    <Panel className="now">
      <div className="now-top">
        <span>
          {isSlide ? 'Slide' : `Round ${question.round}`}
          {!isSlide && question.roundName && ` · ${question.roundName}`}
          {question.tiebreaker && ' · Tiebreaker'}
        </span>
        <span>
          {index + 1} of {questions.length}
        </span>
      </div>

      <div key={question.id} className="now-question">
        {usesFrame(question) ? (
          <LiveFrame question={question} role="host" revealed={showingAnswer} />
        ) : (
          <Preview question={question} />
        )}
        <StepControls />
        {!isSlide && question.answer && (
          <p className="now-answer">
            <span>Answer</span> {question.answer}
          </p>
        )}
      </div>

      {!isSlide && (
        <div className="now-timer">
          <span className={`host-timer ${critical ? 'is-critical' : ''}`}>
            {formatTime(timer.remaining)}
          </span>
          <div className={`time-bar ${critical ? 'is-critical' : ''}`}>
            <span style={{ transform: `scaleX(${part})` }} />
          </div>
          <Button
            icon={timer.running ? Pause : Play}
            onClick={timer.running ? timerPause : timerStart}
          >
            {timer.running ? 'Pause' : 'Start'}
          </Button>
          <Button
            variant="ghost"
            className="btn-icon"
            onClick={timerReset}
            aria-label="Reset timer"
            title="Reset timer"
          >
            <RotateCcw size={18} aria-hidden="true" />
          </Button>
        </div>
      )}

      <div className="now-actions">
        <Button icon={ChevronLeft} onClick={prevQuestion} disabled={index === 0}>
          Previous
        </Button>
        <div className="row gap-xs wrap">
          {waitsForReveal && (
            <Button variant="ghost" icon={Eye} onClick={revealProjectorQuestion}>
              Show question
            </Button>
          )}
          {Object.keys(quiz.buzzer.answers).length > 0 && (
            <Button
              variant="ghost"
              icon={ClipboardList}
              onClick={() => setProjectorView('answers')}
            >
              Show team answers
            </Button>
          )}
          {question.answer?.trim() && !isSlide && (
            <Button
              icon={Eye}
              aria-pressed={showingAnswer}
              onClick={() => setProjectorView(showingAnswer ? 'question' : 'answer')}
            >
              {showingAnswer ? 'Hide answer' : 'Show answer'}
            </Button>
          )}
          {FULLSCREEN_TYPES.includes(question.type) && (
            <Button
              variant="ghost"
              icon={Maximize2}
              aria-pressed={question.fullscreenMedia === true}
              onClick={() =>
                updateQuestion(question.id, { fullscreenMedia: !question.fullscreenMedia })
              }
            >
              {question.fullscreenMedia ? 'Back to the board' : 'Fill the screen'}
            </Button>
          )}
        </div>
        <Button variant="primary" onClick={nextQuestion} disabled={index === questions.length - 1}>
          Next <ChevronRight size={17} aria-hidden="true" />
        </Button>
      </div>

      <ItemStrip />
    </Panel>
  );
}

/** Every item in one scrolling line, with the current one kept in view. */
function ItemStrip() {
  const { quiz, gotoQuestion } = useQuiz();
  const stripRef = useRef(null);
  const { questions, currentQuestionIndex: index } = quiz;

  useEffect(() => {
    const strip = stripRef.current;
    const chip = strip?.children[index];
    if (chip) strip.scrollTo({ left: chip.offsetLeft - strip.clientWidth / 2, behavior: 'smooth' });
  }, [index]);

  let number = 0;
  return (
    <div className="item-strip" ref={stripRef} role="group" aria-label="Go to">
      {questions.map((item, i) => {
        if (!item.isSlide) number += 1;
        const Icon = item.type === 'round-header' ? Flag : InfoIcon;
        const name = item.isSlide ? item.text || 'Slide' : `Question ${number}`;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => gotoQuestion(i)}
            className={`item-chip ${i === index ? 'is-current' : ''} ${item.tiebreaker ? 'is-tiebreaker' : ''}`}
            aria-current={i === index}
            aria-label={name}
            title={item.tiebreaker ? `${name}: tiebreaker, skipped by Next` : name}
          >
            {item.isSlide ? <Icon size={14} aria-hidden="true" /> : number}
            {item.tiebreaker && <Zap size={11} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

function Preview({ question }) {
  const { type } = question;
  const media = type.startsWith('video') ? 'video' : type.startsWith('image') ? 'image' : null;
  return (
    <>
      {type === 'html' ? (
        <HtmlBlock html={question.htmlContent} />
      ) : (
        question.text && <h2 className="host-question">{question.text}</h2>
      )}
      {question.isSlide && question.body && <p className="now-body">{question.body}</p>}
      {media && <MediaPreview type={media} question={question} />}
    </>
  );
}

function MediaPreview({ type, question }) {
  const { mediaData: src, mediaLabel: label, imageFit: fit = 'contain' } = question;
  if (!src) {
    const Icon = type === 'video' ? Video : ImageIcon;
    return (
      <div className="now-media now-media-empty">
        <Icon size={22} aria-hidden="true" />
        {label || 'No file added yet'}
      </div>
    );
  }
  return type === 'video' ? (
    <video className="now-media" src={src} controls />
  ) : (
    <img className="now-media" src={src} alt={label || ''} style={{ objectFit: fit }} />
  );
}
