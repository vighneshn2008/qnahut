import { useTheme } from '../../context/ThemeContext.jsx';

const LAYERS = { curtain: 0, aurora: 3, none: 0 };

/**
 * The background behind the working pages: the same curtain as the 3D set,
 * drawn in plain CSS so it costs nothing on phones.
 */
export default function Backdrop() {
  const { theme } = useTheme();
  const kind = theme.effects.background;
  return (
    <div className={`backdrop backdrop-${kind}`} aria-hidden="true">
      {Array.from({ length: LAYERS[kind] }, (_, index) => (
        <i key={index} />
      ))}
    </div>
  );
}
