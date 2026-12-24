import { useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext.jsx';
import { createPressEffects } from './pressEffects.js';

/** The layer that lightning and sparks are drawn on. `effectsRef` stays empty in calm mode. */
export default function PressEffects({ effectsRef }) {
  const { theme } = useTheme();
  const canvasRef = useRef(null);
  const chosenRef = useRef(theme.effects);
  chosenRef.current = theme.effects;
  const calm = theme.effects.motion === 'calm';

  useEffect(() => {
    if (calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const isOn = (effect) => chosenRef.current[effect];
    const effects = createPressEffects(canvasRef.current, isOn);
    effectsRef.current = effects;
    return () => {
      effectsRef.current = null;
      effects?.dispose();
    };
  }, [calm, effectsRef]);

  return <canvas ref={canvasRef} className="press-effects" aria-hidden="true" />;
}
