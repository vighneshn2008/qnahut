import { useEffect, useState } from 'react';
import { playSound } from '../src/utils/sound.js';

const PAGE = './try.html';
// The lightning strikes and the buzzer sounds before the page changes.
const WAIT = 750;

/**
 * A giant buzzer that opens the page to try QNAHUT on. The 3D stage shows it, with this
 * page's link lying on its cap; without 3D the page shows the same itself. `onPress` hears
 * that a visitor pressed, so that there can be sound.
 */
export default function TryIt({ studio, onPress }) {
  const [isPressed, setPressed] = useState(false);
  const letGo = () => studio?.pressBuzzer(false);

  // Coming back from there with the browser's button finds everything as before.
  useEffect(() => {
    function reset() {
      setPressed(false);
      studio?.strikeBuzzer(false);
    }
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, [studio]);

  function handleClick(event) {
    // Opening it in another tab stays the browser's business.
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (isPressed) return;
    setPressed(true);
    onPress();
    playSound('buzz');
    studio?.strikeBuzzer();
    window.setTimeout(() => window.location.assign(PAGE), WAIT);
  }

  return (
    <section className="site-play" id="play" data-act="play" aria-labelledby="play-title">
      <div className="play-view">
        <div className="play-told">
          <div className="play-board">
            <h2 id="play-title" className="play-question">
              Go on, press it
            </h2>
            <p>Try QNAHUT on the web, without downloading anything.</p>
          </div>
        </div>

        <p className="play-status">
          <strong>Press the buzzer</strong> to try it on the web
        </p>
        <a
          className={`buzzer play-buzzer ${isPressed ? 'is-mine' : ''}`}
          data-buzzer
          href={PAGE}
          draggable={false}
          aria-label="Try it on the web"
          onPointerDown={() => studio?.pressBuzzer(true)}
          onPointerUp={letGo}
          onPointerLeave={letGo}
          onPointerCancel={letGo}
          onClick={handleClick}
        >
          <span className="buzzer-cap">{isPressed ? 'Go!' : 'Try it'}</span>
        </a>
        <p className="play-status">
          <strong>All six screens</strong> and nothing to download
        </p>
      </div>
    </section>
  );
}
