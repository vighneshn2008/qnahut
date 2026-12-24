import { useEffect, useState } from 'react';

const isCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * How many letters of `text` have been typed. It starts once `isOn`, after `wait`
 * seconds, and types `speed` letters a second.
 */
export function useTyping(text, isOn, { wait = 0, speed = 34 } = {}) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!isOn) return undefined;
    if (isCalm()) {
      setCount(text.length);
      return undefined;
    }
    const from = performance.now() + wait * 1000;
    const timer = window.setInterval(() => {
      const typed = Math.floor(((performance.now() - from) / 1000) * speed);
      setCount(Math.min(text.length, Math.max(0, typed)));
      if (typed >= text.length) window.clearInterval(timer);
    }, 30);
    return () => window.clearInterval(timer);
  }, [text, isOn, wait, speed]);
  return count;
}

/** Text that types itself. Its place is kept, and screen readers get all of it at once. */
export default function Typed({ text, isOn, wait, speed, hasCursor = true }) {
  const count = useTyping(text, isOn, { wait, speed });
  return (
    <>
      <span className="code-spoken">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, count)}
        {hasCursor && <i className="cursor" />}
        <span className="code-later">{text.slice(count)}</span>
      </span>
    </>
  );
}
