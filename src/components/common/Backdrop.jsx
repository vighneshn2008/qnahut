import { useTheme } from '../../context/ThemeContext.jsx';

/** How many moving layers each of the theme's backgrounds has. */
const LAYERS = { curtain: 0, aurora: 3, rays: 1, stars: 3, wall: 1, none: 0 };

/**
 * The background behind the working pages, and behind the big screen of a device without 3D:
 * the same one as on the 3D set, drawn in plain CSS so it costs nothing on phones.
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
