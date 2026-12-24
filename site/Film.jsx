import { useEffect, useRef, useState } from 'react';
import { PopTitle } from '../src/components/common/Pop.jsx';
import film from './film/tour.mp4';
import poster from './film/tour.jpg';

/** The whole quiz in one film. Nothing loads but its picture until somebody presses play. */
export default function Film() {
  const videoRef = useRef(null);
  const glowRef = useRef(null);
  const [isOn, setOn] = useState(false);

  // The film's own light falls on the wall behind the screen: a tiny, blurred copy of it.
  useEffect(() => {
    const ctx = glowRef.current.getContext('2d');
    const paint = (picture) => ctx.drawImage(picture, 0, 0, 32, 18);
    if (!isOn) {
      const image = new Image();
      image.onload = () => paint(image);
      image.src = poster;
      return () => {
        image.onload = null;
      };
    }
    const video = videoRef.current;
    // A little of each new picture at a time, so that a cut in the film doesn't flash.
    ctx.globalAlpha = 0.25;
    const timer = window.setInterval(() => !video.paused && paint(video), 90);
    return () => window.clearInterval(timer);
  }, [isOn]);

  function play() {
    const video = videoRef.current;
    setOn(true);
    video.controls = true;
    video.focus({ preventScroll: true });
    // Where a browser refuses, its own controls are there now.
    video.play().catch(() => {});
  }

  return (
    <section className="site-band site-film" id="watch" aria-labelledby="watch-title">
      <PopTitle id="watch-title">Watch a whole quiz in 4 minutes</PopTitle>
      <div className="film-screen">
        <canvas ref={glowRef} width={32} height={18} aria-hidden="true" />
        <video
          ref={videoRef}
          className="led"
          controls={isOn}
          playsInline
          preload="none"
          poster={poster}
          width={1920}
          height={1080}
          aria-label="A tour of QNAHUT, with a spoken guide and subtitles"
        >
          <source src={film} type="video/mp4" />
        </video>
        {!isOn && (
          <button
            type="button"
            className="buzzer film-play"
            aria-label="Play the film"
            onClick={play}
          >
            <span className="buzzer-cap">Play</span>
          </button>
        )}
      </div>
    </section>
  );
}
