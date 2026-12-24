import { useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext.jsx';
import { energyOf, paperColours } from '../../utils/theme.js';
import { createPressEffects } from './pressEffects.js';

/** The layer that lightning and sparks are drawn on. `effectsRef` stays empty in calm mode. */
export default function PressEffects({ effectsRef }) {
  const { theme } = useTheme();
  const canvasRef = useRef(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const calm = theme.effects.motion === 'calm';

  useEffect(() => {
    if (calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const effects = createPressEffects(canvasRef.current, {
      isOn: (effect) => themeRef.current.effects[effect],
      energy: () => energyOf(themeRef.current.effects),
      paper: () => paperColours(themeRef.current.colors, themeRef.current.effects),
    });
    effectsRef.current = effects;
    return () => {
      effectsRef.current = null;
      effects?.dispose();
    };
  }, [calm, effectsRef]);

  return <canvas ref={canvasRef} className="press-effects" aria-hidden="true" />;
}
