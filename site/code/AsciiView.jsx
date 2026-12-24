import { useEffect, useRef } from 'react';
import { createAscii } from './ascii.js';

const FRAMES = 26;

/**
 * Shows a scene from ascii.js as text, one layer per colour. `onFrame(clock, delta)`
 * says how it stands and what else to write on it: { turn, tilt, light, over }.
 */
export default function AsciiView({ scene, columns, rows, view, onFrame, className = '' }) {
  const rootRef = useRef(null);
  const frameRef = useRef(onFrame);
  frameRef.current = onFrame;

  useEffect(() => {
    const root = rootRef.current;
    const layers = [...root.children];
    const picture = createAscii({ columns, rows, view });
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let last = 0;
    let clock = 0;

    function paint(delta) {
      clock += delta;
      const { over, ...pose } = frameRef.current(clock, delta);
      picture.draw(scene, pose, over);
      layers.forEach((layer, ink) => {
        const text = picture.textOf(ink);
        if (layer.firstChild?.data !== text) layer.textContent = text;
      });
    }
    function loop(now) {
      frame = window.requestAnimationFrame(loop);
      if (now - last < 1000 / FRAMES) return;
      paint(Math.min(0.1, (now - last) / 1000));
      last = now;
    }

    paint(0);
    // It only turns while somebody can see it.
    const observer = new IntersectionObserver(([{ isIntersecting }]) => {
      window.cancelAnimationFrame(frame);
      if (isIntersecting && !isCalm) frame = window.requestAnimationFrame(loop);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [scene, columns, rows, view]);

  return (
    <div
      ref={rootRef}
      className={`ascii ${className}`}
      style={{ '--columns': columns, '--rows': rows }}
      aria-hidden="true"
    >
      <pre className="ink-red" />
      <pre className="ink-gold" />
      <pre className="ink-steel" />
      <pre className="ink-white" />
    </div>
  );
}
