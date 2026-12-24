import { useEffect, useMemo, useRef, useState } from 'react';
import { playSound } from '../src/utils/sound.js';
import AsciiView from './code/AsciiView.jsx';
import CodePart from './code/CodePart.jsx';
import { WHITE, buzzerScene } from './code/ascii.js';
import { highlight } from './code/highlight.jsx';

const OPEN_AGAIN = 2600;
const LINES = 9;

const say = (kind, text) => ({ kind, text });
const buzzers = (epoch, order, locked) =>
  JSON.stringify({ type: 'BUZZER', buzzer: { epoch, order, locked } });

/** What a home-made buzzer and the quiz computer say to each other, as in the guide. */
const HELLO = [
  say('in', 'python buzzer.py 1001 192.168.1.20:3000'),
  say('out', 'POST /__qnahut-join {"identifier":"1001"}'),
  say('back', '{"quizId":"…","teamId":"t3","teamKey":"…"}'),
  say('out', '{"type":"SUBSCRIBE","teamId":"t3","key":"…"}'),
  say('back', buzzers(7, [], false)),
  say('note', 'Ready. Hit it.'),
];

/** The way of a bolt of lightning, down to `row`: a column and a character for each. */
function strikeTo(column, row) {
  const path = [];
  let at = column;
  for (let r = row; r >= 0; r -= 1) {
    const step = [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)];
    path.push([at, r, step > 0 ? '/' : step < 0 ? '\\' : '|']);
    // Read from below, a step to the right leans like this: /
    at += step;
  }
  return path;
}

/** A buzzer built at home, drawn in text, and the messages it sends when you hit it. */
export default function HardwareBuzzer({ onPress }) {
  const [log, setLog] = useState(HELLO);
  const [isFirst, setFirst] = useState(false);
  const epoch = useRef(7);
  const [size] = useState(() =>
    window.matchMedia('(max-width: 860px)').matches
      ? { columns: 46, rows: 27 }
      : { columns: 66, rows: 37 },
  );
  const scene = useMemo(buzzerScene, []);
  const hand = useRef({ isDown: false, hitAt: -9, clock: 0, path: [], bits: [] }).current;

  const write = (...lines) => setLog((old) => [...old, ...lines].slice(-LINES));

  useEffect(() => {
    if (!isFirst) return undefined;
    const timer = window.setTimeout(() => {
      epoch.current += 1;
      setFirst(false);
      write(say('back', buzzers(epoch.current, [], false)), say('note', 'Ready. Hit it.'));
    }, OPEN_AGAIN);
    return () => window.clearTimeout(timer);
  }, [isFirst]);

  function hit() {
    hand.isDown = true;
    if (isFirst) return;
    const middle = size.columns / 2;
    const top = Math.round(size.rows * 0.42);
    Object.assign(hand, {
      hitAt: hand.clock,
      path: strikeTo(middle, top),
      bits: Array.from({ length: 34 }, () => {
        const way = Math.random() * Math.PI * 2;
        const speed = 10 + Math.random() * 30;
        return [
          Math.cos(way) * speed,
          -6 - Math.random() * 20,
          '*+.'[Math.floor(Math.random() * 3)],
        ];
      }),
    });
    onPress();
    playSound('press');
    setFirst(true);
    write(
      say('out', `{"type":"BUZZ","epoch":${epoch.current}}`),
      say('back', buzzers(epoch.current, [{ teamId: 't3', time: Date.now() }], true)),
      say('note', 'Your team answers!'),
    );
  }

  function pose(clock, delta) {
    hand.clock = clock;
    const since = clock - hand.hitAt;
    const isPressed = hand.isDown || since < 0.16;
    scene.press += ((isPressed ? 1 : 0) - scene.press) * Math.min(1, delta * (isPressed ? 34 : 9));
    scene.isLit = since < 2.4;
    return {
      turn: 0.62 + clock * 0.55,
      tilt: 0.56 + Math.sin(clock * 0.5) * 0.06,
      light: since < 0.3 ? 1.5 : 1,
      over(put) {
        // The lightning flickers twice, then sparks fall.
        if (since < 0.13 || (since > 0.18 && since < 0.34)) {
          hand.path.forEach(([column, row, letter]) => {
            put(column, row, letter, WHITE);
            put(column + 1, row, letter, WHITE);
          });
        }
        if (since > 1.1) return;
        const [middle, top] = [size.columns / 2, size.rows * 0.42];
        hand.bits.forEach(([across, up, letter]) => {
          put(middle + across * since, top + (up * since + 24 * since * since), letter, WHITE);
        });
      },
    };
  }

  return (
    <CodePart
      id="own-buzzer"
      title="Want a button you can slam?"
      text="Connect any hardware over WebSocket. It joins on the same Wi-Fi and buzzes like any phone, and the guide shows every message it needs."
      guide="guides/hardware.html"
      guideName="Read the hardware guide"
    >
      <button
        type="button"
        className={`pane pane-buzzer ${isFirst ? 'is-hit' : ''}`}
        aria-label="Hit the buzzer"
        onPointerDown={hit}
        onPointerUp={() => (hand.isDown = false)}
        onPointerLeave={() => (hand.isDown = false)}
        onPointerCancel={() => (hand.isDown = false)}
        onClick={({ detail }) => {
          // From the keyboard there is no pointer that lets go.
          if (detail === 0) hit();
          hand.isDown = false;
        }}
      >
        <AsciiView scene={scene} {...size} view={1.62} onFrame={pose} />
        <span className="pane-hint">{isFirst ? 'Buzzed!' : 'Hit it'}</span>
      </button>
      <div className="pane">
        <div className="pane-bar">
          <span>buzzer.py</span>
          <span className="pane-live">{isFirst ? 'locked' : 'open'}</span>
        </div>
        <ol className="wire" aria-label="The messages between the buzzer and the quiz computer">
          {log.map(({ kind, text }, i) => (
            <li key={`${log.length}-${i}`} className={`is-${kind}`}>
              <span>{kind === 'note' ? text : highlight(text)}</span>
            </li>
          ))}
        </ol>
        <p className="code-spoken" role="status">
          {isFirst ? 'Your team buzzed first' : ''}
        </p>
      </div>
    </CodePart>
  );
}
