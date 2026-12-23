import { useEffect, useRef, useState } from 'react';
import Button from '../src/components/common/Button.jsx';
import { Rise, RisingTitle } from '../src/components/common/Rise.jsx';
import { playBuzzerHit, playCorrect } from '../src/utils/sound.js';

const ROUND = [
  ['Which planet has the most known moons?', 'Saturn'],
  ['How many strings does a violin have?', 'Four'],
  ['What is the longest bone in your body?', 'The thigh bone'],
];
const TEAMS = ['You', 'Night Owls', 'Chai Break'];
const YOU = 0;

const between = (from, to) => from + Math.random() * (to - from);

/**
 * Three questions against two teams played by the page. It works like the app:
 * the first press wins, then the quiz master (here, you) decides on the points.
 */
export default function PlayRound() {
  // idle, ready, open, first, answer, done
  const [step, setStep] = useState('idle');
  const [index, setIndex] = useState(0);
  const [press, setPress] = useState(null);
  const [scores, setScores] = useState([0, 0, 0]);
  const openedAt = useRef(0);
  const stageRef = useRef(null);
  const [question, answer] = ROUND[index];
  const isYours = press?.team === YOU;

  useEffect(() => {
    if (step === 'ready') {
      const timer = window.setTimeout(() => setStep('open'), between(900, 1900));
      return () => window.clearTimeout(timer);
    }
    if (step === 'open') {
      openedAt.current = performance.now();
      const team = Math.random() < 0.5 ? 1 : 2;
      const timer = window.setTimeout(() => buzz(team), between(2600, 5200));
      return () => window.clearTimeout(timer);
    }
    if (step === 'first' && press.team !== YOU) {
      const timer = window.setTimeout(() => {
        if (press.isRight) give(press.team);
        setStep('answer');
      }, 1900);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [step, press]);

  function buzz(team) {
    const seconds = (performance.now() - openedAt.current) / 1000;
    if (team === YOU) playBuzzerHit();
    setPress({ team, seconds, isRight: Math.random() < 0.6 });
    setStep('first');
  }

  function give(team) {
    setScores((before) => before.map((score, i) => (i === team ? score + 10 : score)));
  }

  function next() {
    setPress(null);
    if (index + 1 < ROUND.length) {
      setIndex(index + 1);
      setStep('ready');
    } else setStep('done');
  }

  function judge(isRight) {
    if (isRight) {
      give(YOU);
      playCorrect();
    }
    next();
  }

  function start() {
    setIndex(0);
    setPress(null);
    setScores([0, 0, 0]);
    setStep('ready');
    // On a phone the question and the buzzer only just fit together.
    if (window.innerWidth <= 860) stageRef.current.scrollIntoView();
  }

  const best = Math.max(...scores);
  const winners = TEAMS.filter((_, team) => scores[team] === best);
  const status = {
    idle: 'Waiting for the quiz master',
    ready: 'Finger ready',
    open: 'Tap when you know it',
    first: isYours ? 'You’re first!' : `${TEAMS[press?.team]} got there first`,
    answer: isYours ? 'Were you right?' : 'Next one’s yours',
    done: scores[YOU] === best && best > 0 ? 'You won!' : 'Good game',
  }[step];

  return (
    <section className="site-band site-play" id="play" aria-labelledby="play-title">
      <header>
        <RisingTitle id="play-title">Go on, press it</RisingTitle>
        <Rise turn={2}>
          Three questions against two quick teams. Buzz first, then say your answer out loud.
        </Rise>
      </header>

      <div className="play-stage" ref={stageRef}>
        <div className="play-board" aria-live="polite">
          {step === 'idle' && (
            <>
              <p className="play-question">Ready for a round?</p>
              <Button variant="primary" className="btn-big" onClick={start}>
                Start the round
              </Button>
            </>
          )}
          {step === 'ready' && <p className="play-question is-waiting">Question {index + 1}</p>}
          {['open', 'first', 'answer'].includes(step) && (
            <>
              <span className="play-number">Question {index + 1}</span>
              <p className="play-question" key={question}>
                {question.split(' ').map((word, i) => (
                  <span key={`${word}${i}`} style={{ '--turn': i }}>
                    {word}{' '}
                  </span>
                ))}
              </p>
              <div className="play-below">
                {step === 'open' && <span className="play-clock" />}
                {step === 'first' && !isYours && (
                  <p>
                    <strong>{TEAMS[press.team]}</strong> buzzed after {press.seconds.toFixed(2)} s
                  </p>
                )}
                {step === 'first' && isYours && (
                  <>
                    <p>
                      <strong>You</strong> buzzed after {press.seconds.toFixed(2)} s
                    </p>
                    <Button variant="primary" onClick={() => setStep('answer')}>
                      Show the answer
                    </Button>
                  </>
                )}
                {step === 'answer' && (
                  <>
                    <p className="play-answer">{answer}</p>
                    {isYours ? (
                      <span className="play-judge">
                        <Button variant="primary" onClick={() => judge(true)}>
                          I had it, +10
                        </Button>
                        <Button onClick={() => judge(false)}>Not this time</Button>
                      </span>
                    ) : (
                      <span className="play-judge">
                        <p>{press.isRight ? '+10 for them' : 'They got it wrong'}</p>
                        <Button variant="primary" onClick={next}>
                          {index + 1 < ROUND.length ? 'Next question' : 'See the scores'}
                        </Button>
                      </span>
                    )}
                  </>
                )}
              </div>
            </>
          )}
          {step === 'done' && (
            <>
              <p className="play-question">
                {best === 0
                  ? 'Nobody scored. Tough crowd!'
                  : winners.length > 1
                    ? 'It’s a tie!'
                    : winners[0] === 'You'
                      ? 'You win!'
                      : `${winners[0]} win`}
              </p>
              <Button variant="primary" className="btn-big" onClick={start}>
                Play again
              </Button>
            </>
          )}
        </div>

        <ul className="play-teams" aria-label="Scores">
          {TEAMS.map((name, team) => (
            <li
              key={name}
              className={press?.team === team ? 'is-first' : ''}
              style={{ '--rise': best ? scores[team] / 30 : 0 }}
            >
              <span>{name}</span>
              <strong>{scores[team]}</strong>
            </li>
          ))}
        </ul>

        <div className="play-phone">
          <div>
            <p>
              <strong>Your team</strong>
              <b>{scores[YOU]}</b>
            </p>
            <p role="status">{status}</p>
            <button
              type="button"
              className={`buzzer ${isYours ? 'is-mine' : ''}`}
              disabled={step !== 'open'}
              onPointerDown={() => step === 'open' && buzz(YOU)}
              onClick={() => step === 'open' && buzz(YOU)}
            >
              <span className="buzzer-cap">{isYours ? 'First!' : 'Buzz'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
