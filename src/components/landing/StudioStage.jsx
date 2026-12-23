import { useEffect, useRef } from 'react';
import { playBuzzerHit, playCorrect } from '../../utils/sound.js';
import { useTheme } from '../../context/ThemeContext.jsx';

/**
 * Mounts the 3D studio behind the landing page. Three.js is loaded on demand,
 * so phones that only join a quiz never download it.
 *
 * `onReady` receives the studio, or null when this device cannot run WebGL.
 */
export default function StudioStage({ onReady }) {
  const canvasRef = useRef(null);
  const studioRef = useRef(null);
  const { theme } = useTheme();
  const colorsRef = useRef(theme.colors);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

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
          colors: colorsRef.current,
          compact: window.innerWidth < 760,
          still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          // Only rounds the visitor starts make a sound.
          onRound: (moment) => (moment === 'buzz' ? playBuzzerHit() : playCorrect()),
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
    colorsRef.current = theme.colors;
    studioRef.current?.setColors(theme.colors);
  }, [theme.colors]);

  return <canvas ref={canvasRef} className="studio-canvas" aria-hidden="true" />;
}
