import { RisingTitle } from '../common/Rise.jsx';

/** A strip of duct tape with torn ends. */
function Tape({ x, y, turn, length = 190, order }) {
  const end = length / 2;
  const edge = [-24, -14, -5, 5, 14, 24];
  const right = edge.map((v, i) => `${end - (i % 2) * 9},${v}`);
  const left = [...edge].reverse().map((v, i) => `${-end + (i % 2) * 9},${v}`);
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <g className="mess-tape" style={{ '--order': order }}>
        <polygon points={[...right, ...left].join(' ')} fill="#aab0ba" />
        <rect x={-end + 10} y="-15" width={length - 20} height="6" fill="#d5d9e0" />
        <rect x={-end + 10} y="12" width={length - 20} height="5" fill="#868d99" />
      </g>
    </g>
  );
}

/**
 * How quiz nights are usually run: slides, a whiteboard and a buzzer held
 * together with tape, until the tape gives way. In the intro the studio decides how
 * long it stays; the times in landing.css match that. When `scrubbed`, scrolling
 * pulls it apart through --tear (0 to 1).
 */
export default function TapedMess({ scrubbed = false }) {
  return (
    <div className={`mess ${scrubbed ? 'is-scrubbed' : ''}`}>
      <svg viewBox="0 0 1000 520" aria-hidden="true">
        <g transform="translate(690 190) rotate(5)">
          <g className="mess-item" style={{ '--order': 1, '--spin': '24deg' }}>
            <path d="M-130 150 L-165 290 M130 150 L165 290" stroke="#6d7480" strokeWidth="12" />
            <rect x="-220" y="-150" width="440" height="306" rx="12" fill="#8b929e" />
            <rect x="-204" y="-134" width="408" height="274" rx="4" fill="#fbfbf8" />
            <g fill="none" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M-170 -92 h96 M-172 -78 c30 -5 60 4 96 -2" stroke="#2358c5" />
              <path
                d="M-168 -26 v46 M-148 -28 v46 M-128 -26 v46 M-108 -28 v46 M-178 14 L-96 -22"
                stroke="#2358c5"
              />
              <path d="M-168 60 v46 M-148 58 v46" stroke="#2358c5" />
              <path d="M20 -92 h110 M22 -78 c34 -5 70 4 108 -2" stroke="#d0352c" />
              <path d="M26 -26 v46 M46 -28 v46 M66 -26 v46" stroke="#d0352c" />
              <path
                d="M24 78 q14 -26 26 0 t26 0 t26 0 t26 0 t26 0 M28 96 L156 54"
                stroke="#d0352c"
              />
            </g>
            <rect x="-90" y="138" width="180" height="16" rx="6" fill="#6d7480" />
            <rect x="-60" y="130" width="62" height="11" rx="5" fill="#2358c5" />
          </g>
        </g>
        <g transform="translate(312 236) rotate(-6)">
          <g className="mess-item" style={{ '--order': 0, '--spin': '-30deg' }}>
            <rect x="-206" y="-146" width="412" height="272" rx="16" fill="#3d434f" />
            <rect x="-190" y="-130" width="380" height="240" fill="#ffffff" />
            <rect x="-190" y="-130" width="380" height="52" fill="#c8502d" />
            <text x="-168" y="-94" fill="#fff" fontSize="27" fontWeight="700">
              Quiz_final_v3_NEW.pptx
            </text>
            <text x="-160" y="-30" fill="#23262e" fontSize="30" fontWeight="600">
              Q3. Click to add title
            </text>
            <g fill="#b9bec8">
              <rect x="-160" y="0" width="250" height="14" rx="4" />
              <rect x="-160" y="28" width="196" height="14" rx="4" />
              <rect x="-160" y="56" width="226" height="14" rx="4" />
            </g>
            <path d="M-262 146 L-232 122 H232 L262 146 Z" fill="#59606d" />
            <rect x="-262" y="145" width="524" height="16" rx="8" fill="#2b303a" />
          </g>
        </g>
        <g transform="translate(520 416)">
          <g className="mess-item" style={{ '--order': 2, '--spin': '50deg' }}>
            <ellipse cy="52" rx="104" ry="26" fill="#1d2028" />
            <path d="M-104 28 V52 A104 26 0 0 0 104 52 V28 Z" fill="#2b303a" />
            <ellipse cy="28" rx="104" ry="26" fill="#454c5a" />
            <path d="M-72 24 C-72 -52 72 -52 72 24 A72 17 0 0 1 -72 24 Z" fill="#d0352c" />
            <path d="M-48 -4 C-42 -26 -16 -32 6 -30 C-12 -24 -30 -14 -36 6 Z" fill="#fff9" />
          </g>
        </g>
        <Tape x={500} y={150} turn={-24} order={3} />
        <Tape x={424} y={398} turn={34} order={4} length={176} />
        <Tape x={634} y={376} turn={-38} order={5} length={196} />
      </svg>
      <RisingTitle as="p">
        Hosting a quiz shouldn’t mean duct-taping a PPT, a whiteboard and a buzzer together
      </RisingTitle>
    </div>
  );
}
