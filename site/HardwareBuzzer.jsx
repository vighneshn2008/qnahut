/** A home-made buzzer: an arcade button on a box, with its circuit board beside it. */
export default function HardwareBuzzer() {
  const pins = Array.from({ length: 9 }, (_, i) => 252 + i * 15);
  return (
    <svg
      className="site-buzzer"
      viewBox="0 0 640 440"
      role="img"
      aria-label="A home-made buzzer: a big arcade button on a box, wired to a small circuit board"
    >
      <defs>
        <linearGradient id="hb-cap" x1="0" y1="0" x2="0.3" y2="1">
          <stop
            offset="0"
            stopColor="color-mix(in srgb, var(--color-accent-secondary) 60%, #fff)"
          />
          <stop offset="0.5" stopColor="var(--color-accent-secondary)" />
          <stop
            offset="1"
            stopColor="color-mix(in srgb, var(--color-accent-secondary) 65%, #000)"
          />
        </linearGradient>
        <linearGradient id="hb-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-bg-raised)" />
          <stop offset="1" stopColor="color-mix(in srgb, var(--color-bg-raised) 50%, #000)" />
        </linearGradient>
      </defs>
      <ellipse cx="320" cy="398" rx="300" ry="26" fill="#0006" />
      {/* Wires, behind the board */}
      <g fill="none" strokeWidth="7" strokeLinecap="round">
        <path d="M330 300 C 400 300 390 226 462 242" stroke="var(--color-accent-primary)" />
        <path d="M330 326 C 416 330 400 268 462 272" stroke="var(--color-accent-secondary)" />
      </g>
      {/* The box */}
      <path
        d="M72 230 L118 176 H322 L356 230 Z"
        fill="color-mix(in srgb, var(--color-bg-raised) 72%, #fff)"
      />
      <rect x="72" y="230" width="284" height="162" rx="12" fill="url(#hb-front)" />
      <rect x="96" y="262" width="236" height="96" rx="10" fill="var(--color-bg-void)" />
      <text
        x="214"
        y="324"
        textAnchor="middle"
        fill="var(--color-accent-primary)"
        fontFamily="'Unbounded Variable', sans-serif"
        fontSize="38"
        fontWeight="800"
      >
        Team 1
      </text>
      {/* The button moves down when it's pressed */}
      <ellipse cx="216" cy="203" rx="98" ry="25" fill="#0b0b12" />
      <ellipse cx="216" cy="196" rx="98" ry="25" fill="var(--color-accent-primary)" />
      <ellipse
        cx="216"
        cy="193"
        rx="84"
        ry="20"
        fill="color-mix(in srgb, var(--color-accent-primary) 45%, #000)"
      />
      <g className="site-buzzer-cap">
        <path
          d="M140 190 V150 C140 74 292 74 292 150 V190 C280 212 152 212 140 190 Z"
          fill="url(#hb-cap)"
        />
        <path d="M166 132 C172 106 206 98 232 102 C214 110 188 118 178 142 Z" fill="#fffa" />
      </g>
      {/* The board */}
      <g transform="rotate(6 530 300)">
        <rect x="462" y="222" width="136" height="172" rx="9" fill="#11151f" />
        <rect
          x="462"
          y="222"
          width="136"
          height="172"
          rx="9"
          fill="none"
          stroke="#fff3"
          strokeWidth="2"
        />
        <rect x="488" y="234" width="84" height="74" rx="4" fill="#c9ced8" />
        <path d="M488 234 H572 V262 L488 292 Z" fill="#eef0f4" />
        <path
          d="M498 226 h12 v-10 h12 v10 h12 v-10 h12 v10 h14"
          fill="none"
          stroke="#d8b04a"
          strokeWidth="4"
        />
        <rect x="510" y="368" width="40" height="28" rx="4" fill="#a4abb8" />
        <rect x="496" y="326" width="26" height="22" rx="3" fill="#2b3140" />
        <circle cx="552" cy="337" r="6" fill="var(--color-accent-primary)" />
        {pins.map((y) => (
          <g key={y} fill="#d8b04a">
            <rect x="465" y={y} width="9" height="8" rx="2" />
            <rect x="586" y={y} width="9" height="8" rx="2" />
          </g>
        ))}
      </g>
    </svg>
  );
}
