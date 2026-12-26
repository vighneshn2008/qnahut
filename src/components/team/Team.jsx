import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useConfirm } from '../../context/DialogContext.jsx';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import { useLetterKeys } from '../../hooks/useLetterKeys.js';
import Button from '../common/Button.jsx';
import { squareName } from '../../../server/tables.js';
import Buzzer from '../common/Buzzer.jsx';
import QuizEnded from '../common/QuizEnded.jsx';
import TeamStage from '../stage/TeamStage.jsx';
import PhonePage from './PhonePage.jsx';
import PressEffects from './PressEffects.jsx';
import { ordinal, signed } from '../../utils/format.js';
import { playSound, wakeSound } from '../../utils/sound.js';

const COUNT_MS = 700;

/** The team's points. New ones are counted up, with what was added next to them. */
function Score({ value, onChange }) {
  const [shown, setShown] = useState(value);
  const [change, setChange] = useState(null);
  const lastRef = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const from = lastRef.current;
    lastRef.current = value;
    if (from === value) return undefined;
    setChange({ points: value - from, at: Date.now() });
    onChangeRef.current(value - from);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const left = 1 - Math.min(1, Math.max(0, now - start) / COUNT_MS);
      setShown(Math.round(value - (value - from) * left ** 3));
      if (left > 0) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <strong className="phone-score">
      {shown}
      {change && (
        <em key={change.at} className={change.points > 0 ? 'is-up' : 'is-down'} aria-hidden="true">
          {signed(change.points)}
        </em>
      )}
    </strong>
  );
}

const columnsFor = (count) => {
  if (count === 2 || count === 4) return 2;
  if (count < 13) return 3;
  return count < 17 ? 4 : 5;
};

/** One of these is this team's table. A square that another team takes is gone. */
function SquareGrid({ tables: { count, taken }, disabled, onPick }) {
  return (
    <div
      className="phone-squares"
      style={{ '--columns': columnsFor(count) }}
      role="group"
      aria-label="Squares"
    >
      {Array.from({ length: count }, (_, square) => (
        <button
          key={square}
          type="button"
          disabled={disabled || taken.includes(square)}
          className={taken.includes(square) ? 'is-taken' : ''}
          onClick={() => onPick(square)}
        >
          {squareName(square)}
        </button>
      ))}
    </div>
  );
}

export default function Team() {
  const {
    quiz,
    teamSession,
    online,
    ended,
    buzz,
    pickSquare,
    submitTeamAnswer,
    enterRole,
    leaveTeam,
  } = useQuiz();
  const { setView } = useNavigation();
  const confirm = useConfirm();
  const [answerDraft, setAnswerDraft] = useState('');
  // What this question brought: { points, epoch }.
  const [result, setResult] = useState(null);
  const stageRef = useRef(null);
  const effectsRef = useRef(null);
  const buzzerRef = useRef(null);
  // The question this phone has pressed for, and not been told about yet.
  const pressedRef = useRef(null);
  // The question it got wrong.
  const wrongRef = useRef(null);

  const team = quiz?.teams.find((t) => t.id === teamSession?.teamId);
  const buzzer = quiz?.buzzer || { order: [], answers: {}, locked: false };
  const place = buzzer.order.findIndex((entry) => entry.teamId === team?.id);
  const alreadyBuzzed = place >= 0;
  const hasAnswered = team ? buzzer.answers[team.id] !== undefined : false;
  const requiresTextAnswer = quiz?.modes.requireTextAnswer === true;
  const isSlide = quiz?.currentIsSlide === true;
  // Handed the question after another team got it wrong.
  const isMyTurn = place === 0 && quiz?.isPassed === true;
  const canBuzz = online && !isSlide && !buzzer.locked && !alreadyBuzzed;
  const onStage = useMemo(
    () => (team ? [{ ...team, buzzed: alreadyBuzzed }] : []),
    [team, alreadyBuzzed],
  );

  useEffect(() => {
    enterRole('team');
    wakeSound();
  }, [enterRole]);

  // The first press of all deserves some more.
  const isFirst = place === 0 && !isMyTurn;
  const epoch = quiz?.buzzerEpoch;
  useEffect(() => {
    if (!isFirst || pressedRef.current !== epoch) return;
    pressedRef.current = null;
    navigator.vibrate?.([60, 40, 60, 40, 60, 40, 320]);
    playSound('first');
    stageRef.current?.triumph();
    if (buzzerRef.current) effectsRef.current?.triumph(buzzerRef.current);
  }, [isFirst, epoch]);

  const showWrong = useCallback(() => {
    if (wrongRef.current === epoch) return;
    wrongRef.current = epoch;
    navigator.vibrate?.([90, 60, 420]);
    playSound('fizzle');
    stageRef.current?.slump();
    if (buzzerRef.current) effectsRef.current?.fizzle(buzzerRef.current);
  }, [epoch]);

  useEffect(() => {
    if (!isMyTurn) return;
    navigator.vibrate?.([80, 60, 200]);
    playSound('turn');
  }, [isMyTurn]);

  // A table of its own, behind the square it has just picked.
  const tables = quiz?.tables;
  const table = tables?.mine ? tables.mine.table + 1 : 0;
  const isPicking = Boolean(tables?.isOpen) && !table;
  const wasPickingRef = useRef(isPicking);
  useEffect(() => {
    const isNew = wasPickingRef.current && table > 0;
    wasPickingRef.current = isPicking;
    if (!isNew) return;
    navigator.vibrate?.([60, 50, 60, 50, 180]);
    playSound('points');
    stageRef.current?.triumph();
    effectsRef.current?.shower();
  }, [isPicking, table]);

  // For a team with a laptop. A button that can't be pressed ignores this as well.
  useLetterKeys({ b: () => buzzerRef.current?.click() });

  // Wrong, and another team may try: nothing tells but the turn that is gone.
  const isOut = quiz?.isOut === true;
  useEffect(() => {
    if (isOut) showWrong();
  }, [isOut, showWrong]);

  // A new question starts with an empty box.
  useEffect(() => {
    setAnswerDraft('');
  }, [quiz?.buzzerEpoch]);

  if (ended) {
    return (
      <PhonePage className="phone-message">
        <QuizEnded until={ended}>
          {team && (
            <p className="ended-score">
              {team.name}: <strong>{team.score}</strong>
            </p>
          )}
          <Button
            variant={ended === 'over' ? 'primary' : 'ghost'}
            onClick={() => {
              leaveTeam();
              setView(VIEWS.JOIN);
            }}
          >
            Join another quiz
          </Button>
        </QuizEnded>
      </PhonePage>
    );
  }

  if (!teamSession || !team) {
    return (
      <PhonePage className="phone-message">
        <h1>{teamSession ? 'Connecting to the quiz…' : 'You have not joined a team yet'}</h1>
        {teamSession ? (
          <Button onClick={leaveTeam}>Join a different quiz</Button>
        ) : (
          <Button variant="primary" onClick={() => setView(VIEWS.JOIN)}>
            Enter a code
          </Button>
        )}
      </PhonePage>
    );
  }

  function handleBuzz() {
    buzz();
    pressedRef.current = epoch;
    navigator.vibrate?.([170, 30, 90, 30, 60]);
    playSound('press');
    stageRef.current?.slam();
    effectsRef.current?.strike(buzzerRef.current);
  }

  function handlePoints(points) {
    setResult({ points, epoch });
    if (points < 0) showWrong();
    else {
      navigator.vibrate?.([60, 50, 60, 50, 180]);
      playSound('points');
      effectsRef.current?.shower();
    }
  }

  function handleSubmitAnswer(event) {
    event.preventDefault();
    submitTeamAnswer(answerDraft);
    playSound('pounce');
  }

  async function handleLeave() {
    const options = { text: 'You can join again with your code.', yes: 'Leave' };
    if (await confirm(`Leave ${team.name}?`, options)) leaveTeam();
  }

  const usesBuzzer = !tables && (quiz.modes.buzzer || requiresTextAnswer) && !quiz.buzzersOff;
  const gained = result?.epoch === epoch ? result.points : 0;

  function statusMessage() {
    if (!online) return 'Reconnecting…';
    if (isPicking) return 'Pick a square!';
    if (table) return 'This is your table!';
    if (gained) {
      const points = `${signed(gained)} ${Math.abs(gained) === 1 ? 'point' : 'points'}`;
      return `${gained > 0 ? 'Yes!' : 'Oh no!'} ${points}`;
    }
    if (!usesBuzzer && !quiz.hasPounced && !isMyTurn) return 'Watch the big screen';
    if (isSlide) return 'Next question coming up';
    if (quiz.pouncing && !hasAnswered) {
      const { right, wrong } = quiz.pouncing;
      return `Sure? Pounce! Right ${signed(right)}, wrong ${signed(wrong)}`;
    }
    if (quiz.pouncing || quiz.hasPounced) return 'You pounced! Your answer is locked in';
    if (hasAnswered) return 'Answer sent';
    if (quiz.isOut) return 'You’ve had your go';
    if (isMyTurn) return 'Your turn! Answer now';
    if (place === 0 && !requiresTextAnswer) return 'You’re first! Answer now';
    if (alreadyBuzzed) return `You buzzed. Number ${place + 1} in line`;
    if (buzzer.locked)
      return quiz.isPassed ? 'Another team is answering' : 'Another team was first';
    if (quiz.isPassed) return 'Open again! Tap if you know it';
    return requiresTextAnswer ? 'Type your answer' : 'Tap when you know it';
  }

  const showsForm =
    !tables && requiresTextAnswer && !isSlide && !hasAnswered && (!buzzer.locked || place >= 0);

  const status = statusMessage();
  // "You're first! Answer now": what comes before the "!" is written big.
  const loud = status.slice(0, status.indexOf('! ') + 1);
  const isGood = gained > 0 || table > 0 || (place === 0 && !gained);
  let buzzerState = canBuzz ? 'ready' : 'off';
  if (alreadyBuzzed && gained >= 0) buzzerState = 'mine';

  return (
    <>
      <PhonePage
        set={
          <>
            <TeamStage
              teams={onStage}
              view="solo"
              className="phone-stage"
              onStage={(stage) => (stageRef.current = stage)}
            />
            <h1 className="phone-team">
              <span>{team.name}</span>
              <Score value={team.score} onChange={handlePoints} />
            </h1>
          </>
        }
        foot={
          <Button variant="ghost" className="phone-leave" onClick={handleLeave}>
            Leave team
          </Button>
        }
      >
        <p role="status" className={`team-status ${isGood ? 'is-good' : ''}`}>
          <span key={status}>
            {loud && <strong>{loud} </strong>}
            {status.slice(loud.length + (loud ? 1 : 0))}
          </span>
        </p>
        {isPicking && (
          <SquareGrid tables={tables} disabled={!online} onPick={(square) => pickSquare(square)} />
        )}
        {table > 0 && (
          <p className="phone-table">
            Table <strong>{table}</strong>
          </p>
        )}
        {usesBuzzer && (
          <div className="phone-controls">
            {!requiresTextAnswer && (
              <>
                <Buzzer
                  ref={buzzerRef}
                  type="button"
                  // Pressing down counts, not letting go. A click without a pointer is the keyboard.
                  onPointerDown={canBuzz ? handleBuzz : undefined}
                  onClick={(event) => event.detail === 0 && handleBuzz()}
                  disabled={!canBuzz}
                  state={buzzerState}
                  text={alreadyBuzzed ? ordinal(place + 1) : 'BUZZ'}
                />
                <p className="phone-key">
                  or press <kbd>B</kbd>
                </p>
              </>
            )}
            {showsForm && (
              <form onSubmit={handleSubmitAnswer} className="phone-form">
                <input
                  className="input"
                  aria-label="Your answer"
                  placeholder="Your answer"
                  value={answerDraft}
                  onChange={(e) => setAnswerDraft(e.target.value)}
                  maxLength={500}
                  // A pounce is a choice, so the keyboard waits until it is wanted.
                  autoFocus={!quiz.pouncing}
                />
                <Button type="submit" variant="primary" block disabled={!answerDraft.trim()}>
                  {quiz.pouncing ? 'Pounce' : 'Send answer'}
                </Button>
              </form>
            )}
          </div>
        )}
      </PhonePage>
      <PressEffects effectsRef={effectsRef} />
    </>
  );
}
