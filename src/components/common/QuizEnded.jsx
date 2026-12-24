import { useEffect, useState } from 'react';
import { formatTime } from '../../utils/format.js';

/**
 * Shown on phones and screens once the quiz master closes the quiz. `until` is
 * how long they keep their place in case it opens again, or 'over'. The big screen
 * (`isScreen`) speaks to the whole room.
 */
export default function QuizEnded({ until, isScreen = false, children }) {
  const [now, setNow] = useState(Date.now);
  const isOver = until === 'over';

  useEffect(() => {
    if (isOver) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [isOver]);

  return (
    <section className="ended">
      <h1 role="status">
        {isOver ? 'That’s the end. Thanks for playing!' : 'The quiz master ended the quiz'}
      </h1>
      {!isOver && isScreen && <p>If it starts again, it comes back here by itself.</p>}
      {!isOver && !isScreen && (
        <p>
          If it starts again, you’ll be back in by yourself. Keeping your place for{' '}
          <strong>{formatTime(Math.max(0, Math.ceil((until - now) / 1000)))}</strong>
        </p>
      )}
      {children}
    </section>
  );
}
