import { useEffect, useRef, useState } from 'react';
import Button from '../src/components/common/Button.jsx';
import { playSound } from '../src/utils/sound.js';

const ROUND = [
  { lines: ['Which planet has', 'the most known moons?'], answer: 'Saturn' },
  { lines: ['How many strings', 'does a violin have?'], answer: 'Four' },
  { lines: ['What is the longest', 'bone in your body?'], answer: 'The thigh bone' },
];
const RIVALS = ['Team 1', 'Team 2', 'Team 3', 'Team 4', 'Team 5', 'Team 6'];
const YOU = -1;
const NO_POINTS = { you: 0, teams: RIVALS.map(() => 0) };
// The quickest rival takes this long at most, in seconds.
const CLOCK = 5.2;
const CHEER_FOR = 2900;

const between = (from, to) => from + Math.random() * (to - from);

/**
 * Three questions against the six teams on the stage, which the page plays. It works
 * like the app: the first press wins, then the quiz master (here, you) decides on the
 * points. The 3D stage shows all of it, with this page's button as the giant buzzer in
 * front; without 3D the page shows the same itself. `onPress` hears that a visitor starts
 * to play.
 */
export default function PlayRound({ studio, onPress }) {
  // idle, ready, open, first, answer, cheer, done
  const [step, setStep] = useState('idle');
  const [index, setIndex] = useState(0);
  const [press, setPress] = useState(null);
  const [scores, setScores] = useState(NO_POINTS);
  const openedAt = useRef(0);
  const sectionRef = useRef(null);
  const round = ROUND[index];
  const isYours = press?.team === YOU;
  const isLast = index + 1 === ROUND.length;

  useEffect(() => {
    studio?.setRound({
      step,
      number: index + 1,
      round,
      press,
      scores,
      seconds: CLOCK,
    });
  }, [studio, step, index, round, press, scores]);

  /** Whoever has scrolled on hears no more of it. */
  function sound(...what) {
    const { top, bottom } = sectionRef.current.getBoundingClientRect();
    if (top < window.innerHeight && bottom > 0) playSound(...what);
  }

  useEffect(() => {
    const later = (action, wait) => {
      const timer = window.setTimeout(action, wait);
      return () => window.clearTimeout(timer);
    };
    if (step === 'ready') return later(() => setStep('open'), between(1300, 2200));
    if (step === 'open') {
      openedAt.current = performance.now();
      sound('question');
      const team = Math.floor(Math.random() * RIVALS.length);
      return later(() => buzz(team), between(2700, CLOCK * 1000));
    }
    if (step === 'first' && press.team !== YOU) {
      return later(() => {
        if (press.isRight) give(press.team);
        sound(press.isRight ? 'correct' : 'wrong');
        setStep('answer');
      }, 2100);
    }
    if (step === 'cheer') return later(next, CHEER_FOR);
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, press]);

  function buzz(team) {
    const seconds = (performance.now() - openedAt.current) / 1000;
    sound(team === YOU ? 'buzz' : 'buzzer');
    setPress({ team, seconds, isRight: Math.random() < 0.6 });
    setStep('first');
  }

  function give(team) {
    setScores(({ you, teams }) => ({
      you: team === YOU ? you + 10 : you,
      teams: teams.map((score, i) => (i === team ? score + 10 : score)),
    }));
  }

  function next() {
    setPress(null);
    if (isLast) {
      setStep('done');
      if (best) sound('place', hasWon ? 1 : 2);
    } else {
      setIndex(index + 1);
      setStep('ready');
    }
  }

  function takePoints() {
    give(YOU);
    sound('correct', true);
    setStep('cheer');
  }

  function start() {
    onPress();
    sound('pounce');
    setIndex(0);
    setPress(null);
    setScores(NO_POINTS);
    setStep('ready');
  }

  const best = Math.max(scores.you, ...scores.teams);
  const hasWon = best > 0 && scores.you === best;
  const winner = RIVALS[scores.teams.indexOf(best)];
  const isResting = step === 'idle' || step === 'done';
  /** While a question is open, pressing down counts. Letting go is enough to start. */
  function handleDown() {
    studio?.pressBuzzer(true);
    if (step === 'open') buzz(YOU);
  }
  function handleClick(event) {
    if (isResting) start();
    else if (step === 'open' && event.detail === 0) buzz(YOU);
  }
  const letGo = () => studio?.pressBuzzer(false);

  const status = {
    idle: 'Press it to start',
    ready: 'Finger ready',
    open: 'Press when you know it',
    first: isYours ? 'You’re first! Say it out loud' : `${RIVALS[press?.team]} was first`,
    answer: isYours ? 'Be honest!' : 'The next one is yours',
    cheer: 'Well done!',
    done: hasWon ? 'You win!' : best ? `${winner} wins. One more?` : 'Nobody scored. One more?',
  }[step];
  const label = {
    idle: 'Start',
    open: 'Buzz',
    done: 'Again',
  }[step];

  return (
    <section
      className="site-play"
      id="play"
      data-act="play"
      aria-labelledby="play-title"
      ref={sectionRef}
    >
      <div className="play-view">
        <div className="play-told">
          <h2 id="play-title">Go on, press it</h2>
          <p>Three questions against six teams. Buzz first, then say your answer out loud.</p>
          <div className="play-board" aria-live="polite">
            {isResting && <p className="play-question">{step === 'idle' ? 'Ready?' : status}</p>}
            {step === 'ready' && <p className="play-question">Question {index + 1}</p>}
            {!isResting && step !== 'ready' && (
              <p className="play-question">{round.lines.join(' ')}</p>
            )}
            {(step === 'answer' || step === 'cheer') && (
              <p className="play-answer">{round.answer}</p>
            )}
          </div>
          <ul className="play-teams" aria-label="Scores">
            {RIVALS.map((name, team) => (
              <li key={name} className={press?.team === team ? 'is-first' : undefined}>
                <span>{name}</span>
                <strong>{scores.teams[team]}</strong>
              </li>
            ))}
          </ul>
        </div>

        <div className="play-you">
          <p className="play-status" role="status" key={status}>
            {status}
          </p>
          <p className="play-score">
            You <b key={scores.you}>{scores.you}</b>
          </p>
        </div>

        <button
          type="button"
          className={`buzzer play-buzzer ${isYours ? 'is-mine' : ''}`}
          data-buzzer
          disabled={!label}
          onPointerDown={handleDown}
          onPointerUp={letGo}
          onPointerLeave={letGo}
          onPointerCancel={letGo}
          onClick={handleClick}
        >
          <span className="buzzer-cap">{label || (isYours ? 'First!' : 'Wait')}</span>
        </button>

        <div className="play-controls">
          {step === 'first' && isYours && (
            <Button variant="primary" className="btn-big" onClick={() => setStep('answer')}>
              Show the answer
            </Button>
          )}
          {step === 'answer' && isYours && (
            <>
              <Button variant="primary" className="btn-big" onClick={takePoints}>
                I had it, +10
              </Button>
              <Button className="btn-big" onClick={next}>
                Not this time
              </Button>
            </>
          )}
          {step === 'answer' && !isYours && (
            <Button variant="primary" className="btn-big" onClick={next}>
              {isLast ? 'See the scores' : 'Next question'}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
