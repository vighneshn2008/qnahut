import { useEffect, useRef } from 'react';
import { playBuzzerHit, playCorrect } from '../../utils/sound.js';

/** Only rounds the visitor starts make a sound. */
function soundOf(moment, asked) {
  if (asked === null || asked === undefined) return;
  if (moment === 'buzz') playBuzzerHit();
  if (moment === 'correct') playCorrect();
}

/**
 * Mounts the 3D studio behind the landing page. Three.js is loaded on demand,
 * so phones that only join a quiz never download it.
 *
 * `onReady` receives the studio, or null when this device cannot run WebGL.
 * `onMoment` hears what happens on stage (see studioScene.js).
 */
export default function StudioStage({ theme, onReady, onMoment = soundOf }) {
  const canvasRef = useRef(null);
  const studioRef = useRef(null);
  const themeRef = useRef(theme);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const momentRef = useRef(onMoment);
  momentRef.current = onMoment;

  useEffect(() => {
    const canvas = canvasRef.current;
    let active = true;
    let observer;

    function handleVisibility() {
      if (document.hidden) studioRef.current?.stop();
      else studioRef.current?.start();
    }

    import('./studioScene.js')
      .then(({ createStudio }) => {
        if (!active) return;
        const studio = createStudio(canvas, {
          colors: themeRef.current.colors,
          effects: themeRef.current.effects,
          compact: window.innerWidth < 760,
          still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          onMoment: (...what) => momentRef.current(...what),
        });
        studioRef.current = studio;
        observer = new ResizeObserver(() => studio.resize(canvas.clientWidth, canvas.clientHeight));
        observer.observe(canvas);
        studio.resize(canvas.clientWidth, canvas.clientHeight);
        document.addEventListener('visibilitychange', handleVisibility);
        readyRef.current(studio);
        studio.start();
      })
      .catch((error) => {
        console.warn('The 3D studio could not start.', error);
        if (active) readyRef.current(null);
      });

    return () => {
      active = false;
      observer?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      studioRef.current?.dispose();
      studioRef.current = null;
    };
  }, []);

  useEffect(() => {
    themeRef.current = theme;
    studioRef.current?.setTheme(theme.colors, theme.effects);
  }, [theme]);

  return <canvas ref={canvasRef} className="studio-canvas" aria-hidden="true" />;
}
