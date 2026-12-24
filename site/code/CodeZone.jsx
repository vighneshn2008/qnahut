import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useSeen } from '../../src/components/common/Pop.jsx';
import AsciiView from './AsciiView.jsx';
import { boltScene } from './ascii.js';
import Typed from './Typed.jsx';
import './code.css';

const CLONE = 'git clone https://github.com/vighneshn2008/qnahut';
const PARTS = [
  ['customize', 'question'],
  ['own-theme', 'theme'],
  ['own-buzzer', 'buzzer'],
];

/** The part in the middle of the window, for the bar at the bottom. */
function useCurrentPart(rootRef) {
  const [current, setCurrent] = useState('');
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach(({ isIntersecting, target }) =>
          setCurrent((now) => {
            if (isIntersecting) return target.id;
            return now === target.id ? '' : now;
          }),
        ),
      { rootMargin: '-50% 0px -50% 0px' },
    );
    PARTS.forEach(([id]) => observer.observe(rootRef.current.querySelector(`#${id}`)));
    return () => observer.disconnect();
  }, [rootRef]);
  return current;
}

function Clock() {
  const read = () =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const [time, setTime] = useState(read);
  useEffect(() => {
    const timer = window.setInterval(() => setTime(read()), 5000);
    return () => window.clearInterval(timer);
  }, []);
  return <span className="tmux-clock">{time}</span>;
}

/** The part of the website for people who write code: one big terminal. */
export default function CodeZone({ children }) {
  const rootRef = useRef(null);
  const introRef = useRef(null);
  const endRef = useRef(null);
  const isSeen = useSeen(introRef, 30);
  const isOver = useSeen(endRef, 10);
  const current = useCurrentPart(rootRef);
  const [isCopied, setCopied] = useState(false);
  const bolt = useMemo(boltScene, []);
  const spin = (clock) => ({ turn: clock * 0.9, tilt: Math.sin(clock * 0.6) * 0.22 });

  const copy = () =>
    navigator.clipboard.writeText(CLONE).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      },
      () => {},
    );

  return (
    <div className="code-room">
      <div className="code-zone" ref={rootRef}>
        <div className="code-bar" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>you@qnahut: ~</span>
        </div>

        <section className="code-intro" ref={introRef} aria-labelledby="code-title">
          <div>
            <p className="code-line">
              <Typed text="whoami" isOn={isSeen} wait={0.3} speed={16} hasCursor={false} />
            </p>
            <h2 id="code-title">
              <Typed text="Crazy coder? Change everything." isOn={isSeen} wait={0.9} speed={26} />
            </h2>
            <p>Questions are HTML. Themes are JSON. A buzzer is anything with a WebSocket.</p>
            <div className="code-clone">
              <code>{CLONE}</code>
              <button type="button" onClick={copy}>
                {isCopied ? <Check size={16} /> : <Copy size={16} />}
                <span aria-live="polite">{isCopied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
          <AsciiView scene={bolt} columns={54} rows={32} view={1.5} onFrame={spin} />
        </section>

        {children}

        <p className="code-line code-exit" ref={endRef}>
          <Typed text="exit" isOn={isOver} wait={0.4} speed={10} />
        </p>
        <nav className="tmux" aria-label="For coders">
          <span className="tmux-name">[qnahut]</span>
          {PARTS.map(([id, name], index) => (
            <a key={id} href={`#${id}`} aria-current={id === current ? 'location' : undefined}>
              {index + 1}:{name}
              <span aria-hidden="true">{id === current ? '*' : ' '}</span>
            </a>
          ))}
          <Clock />
        </nav>
      </div>
    </div>
  );
}
