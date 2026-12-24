import { forwardRef } from 'react';
import { useTheme } from '../../context/ThemeContext.jsx';

const LIGHTS = 28;
// The lights sit this far from the middle of a button that is 100 wide.
const REACH = 45.2;
const CORNER = 21;

/** Points on the edge of the housing, clockwise from the top. */
function edgeOf(isSquare) {
  const side = 2 * (REACH - CORNER);
  const arc = (Math.PI / 2) * CORNER;
  return Array.from({ length: LIGHTS }, (_, i) => {
    const part = i / LIGHTS;
    if (!isSquare) {
      const angle = part * Math.PI * 2;
      return [50 + Math.sin(angle) * REACH, 50 - Math.cos(angle) * REACH];
    }
    // From the middle of one side to the middle of the next, and then turned.
    const quarter = Math.floor(part * 4);
    const along = (part * 4 - quarter) * (side + arc);
    let x = REACH;
    let y = along - arc - REACH + CORNER - side / 2;
    if (along < side / 2) [x, y] = [along, -REACH];
    else if (along < side / 2 + arc) {
      const angle = (along - side / 2) / CORNER;
      x = REACH - CORNER + Math.sin(angle) * CORNER;
      y = CORNER - REACH - Math.cos(angle) * CORNER;
    }
    for (let turn = 0; turn < quarter; turn += 1) [x, y] = [-y, x];
    return [50 + x, 50 + y];
  });
}

const EDGES = { round: edgeOf(false), square: edgeOf(true) };

/**
 * The button on a team's phone. Little lights chase around it while it can be pressed
 * (`ready`), and turn green once this team has pressed it (`mine`).
 */
const Buzzer = forwardRef(function Buzzer(
  { as: Tag = 'button', state = 'off', text, ...rest },
  ref,
) {
  const { theme } = useTheme();
  const edge = theme.effects.buzzer === 'arcade' ? EDGES.square : EDGES.round;
  return (
    <Tag ref={ref} className={`buzzer is-${state}`} {...rest}>
      <svg className="buzzer-lights" viewBox="0 0 100 100" aria-hidden="true">
        {edge.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="1.5"
            style={{ '--n': Math.min(i, LIGHTS - i), '--i': i % (LIGHTS / 2) }}
          />
        ))}
      </svg>
      <span className="buzzer-cap">
        <strong key={text}>{text}</strong>
      </span>
    </Tag>
  );
});

export default Buzzer;
