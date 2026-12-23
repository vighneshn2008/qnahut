import * as THREE from 'three';
import { ball, clamp01, join, line, loft, markPart, rise, sculpt, surface } from './shapes.js';

/**
 * The people on the set: players in team jackets and the quiz master in a
 * glittering one. Each is a handful of sculpted pieces that share one material,
 * which looks up every part's colour.
 */

const PART = {
  face: 0,
  skin: 1,
  hair: 2,
  jacket: 3,
  sleeve: 4,
  trim: 5,
  trousers: 6,
  shoes: 7,
  ink: 8,
  white: 9,
  accent: 10,
  mouth: 11,
};
const PARTS = Object.keys(PART).length;
// How rough each part is, in the order above.
const ROUGH = [0.52, 0.55, 0.42, 0.72, 0.62, 0.6, 0.8, 0.35, 0.12, 0.3, 0.5, 0.45];

/* ---- The head ---- */

/** A skull with full cheeks and a small chin; `out` is how far off it. */
function skullAt(x, y, z, out = 0) {
  const jaw = rise(-y, -0.05, 1);
  const cheek = Math.exp(-(((y + 0.34) / 0.34) ** 2)) * Math.max(0, z);
  return [
    x * (0.372 * (1 - 0.15 * jaw + 0.07 * cheek) + out),
    y * (0.385 + out),
    z * (0.352 * (1 + 0.06 * cheek - 0.05 * jaw) + out),
  ];
}

/** How far forward the face is at `x`, `y`. */
const faceAt = (x, y) => 0.366 * Math.sqrt(Math.max(0, 1 - (x / 0.39) ** 2 - (y / 0.392) ** 2));

/**
 * Hair that grows from the crown. `reach` says how far down it comes at every
 * angle around the head, in radians; past `fall` it hangs straight down.
 */
function growHair({
  reach,
  thick,
  fall = 9,
  strands = 24,
  groove = 0.007,
  columns = 84,
  rows = 30,
}) {
  return surface(columns, rows, (u, v) => {
    const around = (u * 2 - 1) * Math.PI;
    const along = 1 - v;
    const far = reach(around);
    const s = far * Math.min(1, along / 0.92);
    // The tips turn in, so the hair has a rounded edge.
    const tip = rise(along, 0.84, 1);
    const lock =
      Math.sin(around * strands + Math.sin(s * 3.2 + around * 2) * 1.1) * 0.7 +
      Math.sin(around * strands * 0.41 + 1.3) * 0.6;
    const depth =
      (thick(around, s) + lock * groove * rise(s, 0.12, 0.6)) * (1 - tip * tip) - 0.035 * tip;
    const bow = Math.min(s, fall);
    const [x, y, z] = skullAt(
      Math.sin(bow) * Math.sin(around),
      Math.cos(bow),
      Math.sin(bow) * Math.cos(around),
      depth,
    );
    return [x, y - Math.max(0, s - fall) * 0.385, z];
  });
}

/** Where the hair ends: over the forehead, at the temples, by the ears, at the back. */
const hairline = (front, temple, side, back) => (around) => {
  const a = Math.abs(around);
  return (
    front +
    (temple - front) * rise(a, 0.5, 0.95) +
    (side - temple) * rise(a, 0.92, 1.32) +
    (back - side) * rise(a, 1.45, 2.1)
  );
};
/** A parting at `at`, from the crown to the forehead. */
const parting = (around, at) => Math.exp(-(((around - at) / 0.09) ** 2));

const HAIR = {
  short: () => [
    growHair({
      reach: hairline(0.93, 1.12, 1.66, 2.25),
      thick: (a, s) =>
        0.05 + 0.045 * rise(s, 0.1, 0.85) * Math.exp(-((a / 1.1) ** 2)) - 0.024 * parting(a, -0.55),
    }),
  ],
  quiff: () => [
    growHair({
      reach: hairline(0.86, 1.05, 1.62, 2.25),
      thick(a, s) {
        const front = Math.exp(-(((a + 0.12) / 0.75) ** 2)) * rise(s, 0.08, 0.72);
        const shaved = rise(Math.abs(a), 0.95, 1.5) * rise(s, 0.75, 1.2);
        return 0.06 + 0.17 * front - 0.035 * shaved;
      },
      groove: 0.011,
      strands: 19,
    }),
  ],
  spiky: () => {
    const shapes = [
      growHair({ reach: hairline(0.92, 1.1, 1.6, 2.25), thick: () => 0.045, groove: 0.01 }),
    ];
    const rings = [
      { count: 1, down: 0.05, tall: 0.24 },
      { count: 6, down: 0.42, tall: 0.23 },
      { count: 10, down: 0.86, tall: 0.18 },
    ];
    for (const { count, down, tall } of rings) {
      for (let i = 0; i < count; i += 1) {
        const around = ((i + 0.5) / count) * Math.PI * 2 + down;
        // The spikes at the back lie lower, and all lean a little to one side.
        const spike = loft(
          [
            [-0.05, 0.1, 0.1],
            [0.04, 0.085, 0.085],
            [tall * 0.62, 0.042, 0.042, 0.02],
            [tall, 0.004, 0.004, 0.05],
          ],
          { around: 10, steps: 2 },
        );
        spike.rotateX(down + 0.12);
        spike.rotateY(around);
        const [x, y, z] = skullAt(
          Math.sin(down) * Math.sin(around),
          Math.cos(down),
          Math.sin(down) * Math.cos(around),
        );
        spike.translate(x, y, z);
        shapes.push(spike);
      }
    }
    return shapes;
  },
  afro: () => [
    growHair({
      reach: hairline(0.98, 1.2, 1.7, 2.3),
      thick: (a, s) =>
        0.17 +
        0.035 * Math.cos(s) +
        0.017 * Math.sin(a * 17 + s * 5) * Math.sin(s * 19) +
        0.012 * Math.sin(a * 29 - s * 11) * Math.sin(s * 31 + 1),
      groove: 0,
      columns: 128,
      rows: 60,
    }),
  ],
  bun: () => {
    const knot = sculpt(
      (x, y, z) => {
        const twist = 1 + 0.045 * Math.sin(Math.atan2(x, z) * 5 + y * 5);
        return [x * 0.165 * twist, 0.485 + y * 0.145 * twist, -0.1 + z * 0.165 * twist];
      },
      40,
      24,
    );
    return [
      growHair({
        reach: hairline(0.9, 1.14, 1.55, 2.3),
        thick: (a, s) => 0.036 + 0.02 * Math.cos(s),
        groove: 0.009,
        strands: 30,
      }),
      knot,
    ];
  },
  bob: () => [
    growHair({
      reach: hairline(1.08, 1.32, 2.24, 2.3),
      thick: (a, s) => 0.062 + 0.036 * rise(s, 0.9, 1.9) - 0.016 * rise(s, 2.05, 2.3),
      fall: 1.62,
      strands: 26,
    }),
  ],
  long: () => [
    growHair({
      reach: hairline(0.86, 1.3, 2.9, 3.15),
      thick: (a, s) =>
        0.058 +
        0.03 * rise(s, 0.6, 1.6) +
        0.017 * Math.sin(s * 5.2 + a * 1.5) * rise(s, 1.5, 2.4) -
        0.028 * parting(a, 0.3) * rise(s, 0.02, 0.2),
      fall: 1.6,
      strands: 21,
      groove: 0.009,
      rows: 40,
    }),
  ],
  cap: () => [growHair({ reach: hairline(0.6, 0.9, 1.72, 2.3), thick: () => 0.04, groove: 0.008 })],
};

/** A baseball cap, worn over short hair. */
function capShapes() {
  const crown = surface(60, 18, (u, v) => {
    const around = (u * 2 - 1) * Math.PI;
    const s = (1 - v) * (1.2 + 0.14 * Math.cos(around));
    const seam = Math.exp(-((Math.sin(around * 3) / 0.09) ** 2)) * 0.006;
    const out = 0.072 - seam - 0.03 * rise(1 - v, 0.95, 1);
    return skullAt(
      Math.sin(s) * Math.sin(around),
      Math.cos(s) + 0.02,
      Math.sin(s) * Math.cos(around),
      out,
    );
  });
  const visor = (lift) =>
    surface(
      28,
      8,
      (u, v) => {
        const side = u * 2 - 1;
        const out = (1 - v) * Math.sqrt(Math.max(0, 1 - side ** 4 * 0.94));
        const x = side * (0.31 - 0.03 * (1 - v));
        const y = 0.135 - 0.075 * side ** 2 - 0.05 * out + lift;
        return [x, y, 0.3 - 0.12 * side ** 2 + out * 0.3];
      },
      false,
    );
  return [crown, visor(0.012), visor(-0.012), ball([0.03, 0.02, 0.03], [0, 0.468, 0], 12, 8)];
}

function headShape(style, glasses) {
  const shapes = [
    markPart(
      sculpt((x, y, z) => skullAt(x, y, z), 44, 30),
      PART.face,
    ),
    markPart(ball([0.043, 0.038, 0.04], [0, -0.045, faceAt(0, -0.045) + 0.004], 14, 10), PART.skin),
  ];
  for (const side of [-1, 1]) {
    shapes.push(
      markPart(ball([0.045, 0.085, 0.062], [side * 0.372, -0.03, -0.01], 14, 10), PART.skin),
    );
    shapes.push(
      markPart(ball([0.02, 0.05, 0.035], [side * 0.403, -0.028, 0.01], 10, 8), PART.accent),
    );
  }
  // The inside of an ear is just a darker skin; the accent is kept for clothes.
  shapes.slice(-4).forEach((shape) => {
    const { part } = shape.attributes;
    if (part.getX(0) === PART.accent) part.array.fill(PART.skin);
  });
  HAIR[style]().forEach((shape) => shapes.push(markPart(shape, PART.hair)));
  if (style === 'cap') capShapes().forEach((shape) => shapes.push(markPart(shape, PART.accent)));
  if (style === 'bun')
    shapes.push(
      markPart(
        new THREE.TorusGeometry(0.115, 0.026, 8, 24).rotateX(1.35).translate(0, 0.395, -0.085),
        PART.accent,
      ),
    );
  if (glasses) {
    for (const side of [-1, 1]) {
      const x = side * 0.137;
      const rim = new THREE.TorusGeometry(0.108, 0.0145, 10, 36);
      rim.rotateY(side * 0.3).translate(x, 0.032, faceAt(x, 0.032) + 0.038);
      const arm = line(
        [
          [side * 0.24, 0.045, 0.29],
          [side * 0.36, 0.045, 0.16],
          [side * 0.395, 0.03, -0.02],
        ],
        0.011,
        { steps: 10, sides: 6 },
      );
      shapes.push(markPart(rim, PART.ink), markPart(arm, PART.ink));
    }
    const bridge = line(
      [
        [-0.035, 0.045, 0.4],
        [0, 0.06, 0.41],
        [0.035, 0.045, 0.4],
      ],
      0.012,
      { steps: 8, sides: 6 },
    );
    shapes.push(markPart(bridge, PART.ink));
  }
  return join(shapes);
}

const EYE = { x: 0.134, y: 0.03 };
const MOUTH = -0.115;

/** Both eyes in one piece around their own middle, so that they blink by flattening. */
function eyesShape() {
  const shapes = [];
  for (const side of [-1, 1]) {
    const z = faceAt(EYE.x, EYE.y);
    const eye = ball([0.053, 0.073, 0.03], [0, 0, 0], 20, 16);
    eye.rotateY(side * 0.32).translate(side * EYE.x, 0, z + 0.002);
    const glint = ball([0.0175, 0.021, 0.01], [side * EYE.x + 0.017, 0.028, z + 0.029], 10, 8);
    const low = ball([0.008, 0.009, 0.006], [side * EYE.x - 0.016, -0.026, z + 0.029], 8, 6);
    shapes.push(markPart(eye, PART.ink), markPart(glint, PART.white), markPart(low, PART.white));
  }
  return join(shapes);
}

function browsShape() {
  const shapes = [-1, 1].map((side) => {
    const points = [-1, -0.4, 0.3, 1].map((t) => {
      const x = side * (EYE.x + 0.006) + t * 0.058;
      const y = 0.012 - 0.018 * (t * side + 0.15) ** 2;
      return [x, y, faceAt(x, 0.165 + y) + 0.008];
    });
    return markPart(line(points, 0.0165, { steps: 14, sides: 8 }), PART.hair);
  });
  return join(shapes);
}

function smileShape() {
  const points = [-1, -0.6, 0, 0.6, 1].map((t) => {
    const x = t * 0.098;
    const y = 0.048 * t * t - 0.03;
    return [x, y, faceAt(x, MOUTH + y) + 0.005];
  });
  const ends = [points[0], points.at(-1)].map((at) => ball([0.0135, 0.0135, 0.0135], at, 8, 6));
  return join([line(points, 0.0125, { steps: 24 }), ...ends].map((s) => markPart(s, PART.ink)));
}

/** An open, laughing mouth with teeth and a tongue. */
function mouthShape() {
  const patch = (from, to, narrow, out) =>
    surface(
      24,
      6,
      (u, v) => {
        const side = (u * 2 - 1) * narrow;
        const x = side * 0.112;
        const top = 0.02 * side * side;
        const deep = 0.135 * Math.sqrt(Math.max(0, 1 - Math.abs(side) ** 3));
        const y = top - deep * (from + (to - from) * (1 - v));
        return [x, y, faceAt(x, MOUTH + y) + out];
      },
      false,
    );
  return join([
    markPart(patch(0, 1, 1, 0.005), PART.mouth),
    markPart(patch(0.03, 0.27, 0.88, 0.009), PART.white),
    markPart(patch(0.66, 0.97, 0.62, 0.008), PART.skin),
  ]);
}

/* ---- The body ---- */

const JACKET = [
  [0.0, 0.25, 0.2],
  [0.03, 0.315, 0.25],
  [0.11, 0.318, 0.252],
  [0.15, 0.335, 0.265],
  [0.28, 0.362, 0.285],
  [0.48, 0.35, 0.272],
  [0.68, 0.362, 0.262],
  [0.8, 0.335, 0.24],
  [0.89, 0.235, 0.19],
  [0.95, 0.15, 0.145],
];
const SUIT = [
  [-0.1, 0.27, 0.21],
  [-0.06, 0.35, 0.27],
  [0.1, 0.33, 0.262],
  [0.34, 0.318, 0.255],
  [0.6, 0.352, 0.264],
  [0.8, 0.365, 0.255],
  [0.9, 0.325, 0.232],
  [0.98, 0.215, 0.18],
  [1.04, 0.14, 0.14],
];

/** The front of a jacket: a point at `x`, `y`, a little `out` from the cloth. */
function chestAt(rings, x, y, out) {
  let i = 0;
  while (i < rings.length - 2 && rings[i + 1][0] < y) i += 1;
  const [a, b] = [rings[i], rings[i + 1]];
  const t = clamp01((y - a[0]) / (b[0] - a[0]));
  const wide = a[1] + (b[1] - a[1]) * t;
  const deep = a[2] + (b[2] - a[2]) * t;
  return [x, y, deep * Math.sqrt(Math.max(0, 1 - (x / wide) ** 2)) + out];
}

const BOLT = [
  [0.022, 0.075],
  [-0.036, -0.008],
  [-0.004, -0.004],
  [-0.026, -0.078],
  [0.038, 0.016],
  [0.006, 0.012],
];

function jacketShape() {
  const band = (from, to, wide, deep) =>
    loft(
      [
        [from, wide * 0.94, deep * 0.94],
        [from + 0.012, wide, deep],
        [to - 0.012, wide, deep],
        [to, wide * 0.94, deep * 0.94],
      ],
      { around: 40, steps: 2 },
    );
  const zip = surface(
    2,
    18,
    (u, v) => chestAt(JACKET, (u - 0.5) * 0.028, 0.04 + v * 0.84, 0.009),
    false,
  );
  // The bolt from the logo, sewn on the chest.
  const patch = surface(
    20,
    6,
    (u, v) => {
      const angle = u * Math.PI * 2;
      const r = v * 0.105;
      return chestAt(JACKET, 0.165 - Math.sin(angle) * r, 0.61 + Math.cos(angle) * r, 0.012);
    },
    true,
  );
  const bolt = new THREE.ShapeGeometry(
    new THREE.Shape(BOLT.map(([x, y]) => new THREE.Vector2(x, y))),
  );
  const { position } = bolt.attributes;
  for (let i = 0; i < position.count; i += 1)
    position.setXYZ(
      i,
      ...chestAt(JACKET, 0.165 + position.getX(i), 0.61 + position.getY(i), 0.021),
    );
  bolt.computeVertexNormals();
  return join([
    markPart(loft(JACKET, { around: 40 }), PART.jacket),
    markPart(band(0.0, 0.055, 0.33, 0.264), PART.trim),
    markPart(band(0.068, 0.12, 0.33, 0.264), PART.sleeve),
    markPart(band(0.9, 0.985, 0.17, 0.165), PART.trim),
    markPart(zip, PART.trim),
    markPart(patch, PART.sleeve),
    markPart(bolt, PART.trim),
    markPart(
      loft(
        [
          [0.9, 0.115, 0.115],
          [1.08, 0.108, 0.108],
        ],
        { around: 18 },
      ),
      PART.skin,
    ),
  ]);
}

function suitShape() {
  const V = (y) => 0.145 * rise(y, 0.4, 0.98);
  const shirt = surface(
    14,
    16,
    (u, v) => {
      const y = 0.42 + v * 0.6;
      return chestAt(SUIT, (u * 2 - 1) * (V(y) + 0.02), y, 0.008);
    },
    false,
  );
  const lapels = [-1, 1].map((side) =>
    surface(
      5,
      18,
      (u, v) => {
        const y = 0.38 + v * 0.62;
        const wide = 0.028 + 0.062 * Math.sin(Math.PI * clamp01(v * 0.86 + 0.1));
        const across = side > 0 ? u : 1 - u;
        return chestAt(
          SUIT,
          side * (V(y) + across * wide),
          y,
          0.02 + 0.012 * across * (1 - across),
        );
      },
      false,
    ),
  );
  const bow = [-1, 1].map((side) =>
    sculpt(
      (x, y, z) => {
        const flare = 0.4 + 0.75 * clamp01(x * side * 0.5 + 0.5);
        return [side * 0.074 + x * 0.078, 0.975 + y * 0.062 * flare, 0.186 + z * 0.032 * flare];
      },
      18,
      12,
    ),
  );
  return join([
    markPart(loft(SUIT, { around: 40 }), PART.jacket),
    markPart(shirt, PART.white),
    ...lapels.map((shape) => markPart(shape, PART.accent)),
    ...bow.map((shape) => markPart(shape, PART.accent)),
    markPart(ball([0.024, 0.032, 0.026], [0, 0.975, 0.205], 10, 8), PART.accent),
    ...[0.12, 0.27].map((y) =>
      markPart(ball([0.02, 0.02, 0.012], chestAt(SUIT, 0, y, 0.008), 12, 8), PART.ink),
    ),
    markPart(
      loft(
        [
          [0.93, 0.125, 0.125],
          [1.02, 0.128, 0.128],
          [1.05, 0.12, 0.12],
        ],
        { around: 20 },
      ),
      PART.white,
    ),
    markPart(
      loft(
        [
          [0.98, 0.112, 0.112],
          [1.18, 0.106, 0.106],
        ],
        { around: 18 },
      ),
      PART.skin,
    ),
  ]);
}

function legsShape() {
  const shapes = [
    markPart(
      loft(
        [
          [-0.16, 0.2, 0.15],
          [-0.1, 0.275, 0.205],
          [0.02, 0.292, 0.225],
          [0.08, 0.28, 0.215],
        ],
        { around: 28 },
      ),
      PART.trousers,
    ),
  ];
  for (const side of [-1, 1]) {
    const x = side * 0.155;
    shapes.push(
      markPart(
        loft(
          [
            [-0.95, 0.085, 0.085, 0, x],
            [-0.93, 0.108, 0.112, 0, x],
            [-0.55, 0.112, 0.118, 0.012, x],
            [-0.2, 0.135, 0.146, 0, x * 0.95],
            [-0.04, 0.138, 0.16, 0, x * 0.9],
          ],
          { around: 20 },
        ),
        PART.trousers,
      ),
      markPart(
        sculpt(
          (a, b, c) => {
            const toe = 0.9 + 0.12 * Math.max(0, c);
            return [x + a * 0.108 * toe, -0.935 + Math.max(-0.38, b) * 0.105, 0.07 + c * 0.2];
          },
          24,
          16,
        ),
        PART.shoes,
      ),
      markPart(
        loft(
          [
            [-1.02, 0.1, 0.19, 0.07, x],
            [-1.012, 0.116, 0.208, 0.07, x],
            [-0.982, 0.116, 0.208, 0.07, x],
            [-0.972, 0.1, 0.19, 0.07, x],
          ],
          { around: 28, steps: 1 },
        ),
        PART.trim,
      ),
    );
  }
  return join(shapes);
}

/* ---- The arms ---- */

const upperArmShape = () =>
  markPart(
    loft(
      [
        [-0.43, 0.02, 0.02],
        [-0.41, 0.08, 0.08],
        [-0.34, 0.112, 0.11],
        [-0.16, 0.122, 0.12],
        [0.0, 0.128, 0.126],
        [0.07, 0.09, 0.09],
        [0.095, 0.02, 0.02],
      ],
      { around: 20 },
    ),
    PART.sleeve,
  );

function forearmShape(side) {
  const shapes = [
    markPart(
      loft(
        [
          [-0.27, 0.088, 0.086],
          [-0.24, 0.106, 0.104],
          [-0.12, 0.111, 0.109],
          [0.0, 0.11, 0.108],
          [0.06, 0.08, 0.08],
          [0.085, 0.02, 0.02],
        ],
        { around: 20 },
      ),
      PART.sleeve,
    ),
    markPart(
      loft(
        [
          [-0.315, 0.086, 0.084],
          [-0.305, 0.1, 0.098],
          [-0.27, 0.102, 0.1],
          [-0.255, 0.092, 0.09],
        ],
        { around: 20, steps: 2 },
      ),
      PART.trim,
    ),
    // The palm, four fingers a little curled, and a thumb.
    markPart(ball([0.086, 0.088, 0.062], [0, -0.375, 0.004], 18, 12), PART.skin),
  ];
  for (let i = 0; i < 4; i += 1) {
    const x = (i - 1.5) * 0.042;
    const long = 0.058 - Math.abs(i - 1.4) * 0.008;
    shapes.push(
      markPart(
        line(
          [
            [x, -0.41, 0.006],
            [x * 1.08, -0.445 - long * 0.4, 0.016],
            [x * 1.04, -0.455 - long, 0.042],
          ],
          0.0255,
          { steps: 6, sides: 8 },
        ),
        PART.skin,
      ),
      markPart(ball([0.0255, 0.0255, 0.0255], [x * 1.04, -0.455 - long, 0.042], 10, 8), PART.skin),
    );
  }
  const thumb = [side * -0.106, -0.418, 0.052];
  shapes.push(
    markPart(
      line([[side * -0.055, -0.355, 0.012], [side * -0.093, -0.385, 0.034], thumb], 0.0275, {
        steps: 6,
        sides: 8,
      }),
      PART.skin,
    ),
    markPart(ball([0.0275, 0.0275, 0.0275], thumb, 10, 8), PART.skin),
  );
  return join(shapes);
}

/* ---- Putting people together ---- */

/** Arm poses: [shoulder x, shoulder z (outwards), elbow x] for the right, then left arm. */
export const POSES = {
  rest: [-0.62, 0.12, -1.05, -0.62, 0.12, -1.05],
  think: [-1.05, -0.2, -2.0, -0.62, 0.12, -1.05],
  windup: [-2.7, 0.15, -0.5, -0.5, 0.15, -1.0],
  slam: [-0.95, 0.0, -0.3, -0.6, 0.2, -1.0],
  raise: [-3.0, 0.16, -0.12, -0.62, 0.12, -1.05],
  cheer: [-2.85, 0.42, -0.25, -2.85, 0.42, -0.25],
  punch: [-3.0, 0.1, -0.1, -0.9, 0.45, -1.9],
  clap: [-1.05, -0.32, -1.05, -1.05, -0.32, -1.05],
  hostTalk: [-0.75, 0.1, -1.75, -0.95, 0.35, -0.9],
  hostPoint: [-0.75, 0.1, -1.75, -1.9, 1.15, -0.15],
  hostListen: [-0.75, 0.1, -1.75, -0.1, 0.12, -0.25],
  holdClap: [-1.05, -0.24, -1.05, -1.05, -0.24, -1.05],
  hostDesk: [-0.75, 0.1, -1.75, -0.75, -0.12, -0.75],
  hostCheer: [-0.75, 0.1, -1.75, -2.9, 0.3, -0.15],
};

export function createFigures({ track, palette }) {
  const shared = {};
  const geometry = (key, make) => (shared[key] ||= track(make()));
  const people = [];
  const clock = { value: 0 };
  const rim = { value: new THREE.Color() };

  /** One material per person; they all run the same program. */
  function makeMaterial(glitter) {
    const tones = Array.from({ length: PARTS }, () => new THREE.Color(1, 1, 1));
    const material = track(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
    material.shadowSide = THREE.FrontSide;
    material.customProgramCacheKey = () => 'figure';
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        tones: { value: tones },
        glitter: { value: glitter ? 1 : 0 },
        rim,
        clock,
      });
      shader.vertexShader = shader.vertexShader.replace(
        'void main() {',
        'attribute float part;\nflat varying float vPart;\nvarying vec3 vAt;\nvoid main() {\nvPart = part;\nvAt = position;',
      );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          'void main() {',
          `
          flat varying float vPart;
          varying vec3 vAt;
          uniform vec3 tones[${PARTS}];
          uniform vec3 rim;
          uniform float glitter, clock;
          const float ROUGH[${PARTS}] = float[${PARTS}](${ROUGH.map((r) => r.toFixed(2)).join(', ')});
          void main() {
            int part = int(vPart + 0.5);`,
        )
        .replace(
          '#include <color_fragment>',
          `
          vec3 tone = tones[part];
          if (part == ${PART.face} && vAt.z > 0.0) {
            // Rosy cheeks.
            vec2 cheek = vec2(abs(vAt.x) - 0.222, vAt.y + 0.1);
            tone = mix(tone, tone * vec3(1.16, 0.62, 0.58), exp(-dot(cheek, cheek) * 190.0) * 0.6);
          }
          diffuseColor.rgb *= tone;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ROUGH[part];')
        .replace(
          '#include <opaque_fragment>',
          `
          float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.4);
          float above = 0.5 + 0.5 * dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, -0.6, 0.0)).xyz));
          outgoingLight += rim * edge * above * above * (0.25 + tone);
          if (glitter > 0.5 && (part == ${PART.jacket} || part == ${PART.sleeve})) {
            // Sequins that catch the light as the wearer moves.
            vec3 cell = floor(vAt * 62.0);
            float one = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            float turn = one * 90.0 + dot(normalize(vViewPosition), vec3(31.0, 47.0, 19.0));
            float flash = pow(0.5 + 0.5 * sin(turn + clock * (0.7 + one * 1.6)), 30.0);
            outgoingLight *= 0.82 + 0.36 * one;
            outgoingLight += mix(tone, vec3(1.0), 0.45) * flash * 1.7;
          }
          #include <opaque_fragment>`,
        );
    };
    return { material, tones };
  }

  function dress({ tones, skin, hair, host, shirt }) {
    tones[PART.face].set(skin);
    tones[PART.skin].set(skin).multiplyScalar(0.94);
    tones[PART.hair].set(hair);
    // Two jackets from the same three colours: a pair belongs together, but isn't twins.
    const cloth = palette.raised.clone().lerp(palette.text, 0.1).multiplyScalar(1.5);
    const cream = palette.text.clone().multiplyScalar(0.86);
    const [body, arms] = shirt ? [cream, cloth] : [cloth, cream];
    tones[PART.jacket].copy(host ? palette.primary : body);
    tones[PART.sleeve].copy(host ? palette.primary : arms);
    tones[PART.trim].copy(palette.primary);
    if (host) tones[PART.trim].copy(palette.text);
    tones[PART.trousers].copy(palette.panel).lerp(palette.void, 0.4);
    tones[PART.shoes].copy(host ? palette.void : cream);
    tones[PART.ink].set('#0b0910');
    tones[PART.white].set('#ffffff');
    tones[PART.accent].copy(palette.secondary);
    tones[PART.mouth].set('#5a0f1c');
  }

  function add(parent, shape, material, shadow = true) {
    const item = new THREE.Mesh(shape, material);
    item.castShadow = shadow;
    item.receiveShadow = shadow;
    parent.add(item);
    return item;
  }

  function makeArm(body, side, shoulderY, material) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.385, shoulderY, 0);
    body.add(shoulder);
    add(shoulder, geometry('upperArm', upperArmShape), material);
    const elbow = new THREE.Group();
    elbow.position.y = -0.36;
    shoulder.add(elbow);
    add(
      elbow,
      geometry(`forearm${side}`, () => forearmShape(side)),
      material,
    );
    return { shoulder, elbow, side };
  }

  /** `shirt` swaps the colours of a player's jacket. */
  function makePerson({ skin, hair, style, glasses = false, host = false, shirt = false }) {
    const { material, tones } = makeMaterial(host);
    const wears = { tones, skin, hair, host, shirt };
    dress(wears);
    const group = new THREE.Group();
    const body = new THREE.Group();
    body.position.y = 1.02;
    group.add(body);
    const shoulderY = host ? 0.86 : 0.77;
    add(body, host ? geometry('suit', suitShape) : geometry('jacket', jacketShape), material);
    const legs = add(body, geometry('legs', legsShape), material);

    const head = new THREE.Group();
    head.position.y = shoulderY + 0.52;
    body.add(head);
    add(
      head,
      geometry(`head-${style}-${glasses}`, () => headShape(style, glasses)),
      material,
    );
    const eyes = add(head, geometry('eyes', eyesShape), material, false);
    eyes.position.y = EYE.y;
    const brows = add(head, geometry('brows', browsShape), material, false);
    brows.position.y = 0.165;
    const smile = add(head, geometry('smile', smileShape), material, false);
    smile.position.y = MOUTH;
    const mouth = add(head, geometry('mouth', mouthShape), material, false);
    mouth.position.y = MOUTH + 0.012;
    mouth.visible = false;

    const right = makeArm(body, -1, shoulderY, material);
    const left = makeArm(body, 1, shoulderY, material);
    if (host) {
      const mic = new THREE.Group();
      mic.position.set(0, -0.42, 0.05);
      mic.rotation.x = 1.75;
      right.elbow.add(mic);
      const stick = () =>
        join([
          markPart(
            loft(
              [
                [-0.2, 0.026, 0.026],
                [0.17, 0.042, 0.042],
              ],
              { around: 16 },
            ),
            PART.ink,
          ),
          markPart(ball([0.078, 0.082, 0.078], [0, 0.225, 0], 20, 14), PART.trim),
          markPart(
            new THREE.TorusGeometry(0.074, 0.014, 8, 24).rotateX(Math.PI / 2).translate(0, 0.21, 0),
            PART.ink,
          ),
        ]);
      add(mic, geometry('mic', stick), material);
    }
    const person = {
      group,
      body,
      head,
      legs,
      eyes,
      brows,
      smile,
      mouth,
      right,
      left,
      wears,
      pose: [...POSES[host ? 'hostTalk' : 'rest']],
      target: POSES[host ? 'hostTalk' : 'rest'],
      look: 0,
      lookTarget: 0,
      phase: Math.random() * 10,
      baseY: body.position.y,
    };
    people.push(person);
    return person;
  }

  function movePerson(
    person,
    delta,
    now,
    { talk = 0, bounce = 0, happy = 0, sad = 0, speed = 9 } = {},
  ) {
    const ease = 1 - Math.exp(-delta * speed);
    person.pose = person.pose.map((value, i) => value + (person.target[i] - value) * ease);
    [person.right, person.left].forEach((arm, i) => {
      const [x, z, elbow] = person.pose.slice(i * 3, i * 3 + 3);
      arm.shoulder.rotation.set(x, 0, arm.side * z);
      arm.elbow.rotation.x = elbow;
    });
    const t = now + person.phase;
    person.look += (person.lookTarget - person.look) * (1 - Math.exp(-delta * 6));
    person.head.rotation.set(
      Math.sin(t * 1.3) * 0.035 + (talk ? Math.sin(t * 9) * 0.05 : 0) - happy * 0.12 + sad * 0.3,
      person.look + Math.sin(t * 0.7) * 0.06,
      Math.sin(t * 0.9) * 0.05,
    );
    // In the air the legs kick back; on the ground the body gives a little.
    person.body.position.y = person.baseY + Math.sin(t * 1.9) * 0.006 + bounce;
    person.legs.rotation.x = Math.min(0.7, bounce * 1.6);
    const breath = 1 + Math.sin(t * 1.9) * 0.006;
    person.body.scale.set(breath, 1 + bounce * 0.08, breath);
    const blink = t % 3.7 < 0.13 ? 0.08 : 1;
    person.eyes.scale.y = blink * (1 - happy * 0.3) * (1 - sad * 0.25);
    person.brows.position.y = 0.165 + happy * 0.04 + talk * 0.018 - sad * 0.012;
    const open = Math.max(happy * 0.92, talk * (0.35 + 0.65 * Math.abs(Math.sin(t * 11))));
    person.mouth.scale.set(0.82 + happy * 0.24, Math.max(0.05, open), 1);
    person.mouth.visible = open >= 0.12;
    person.smile.visible = !person.mouth.visible;
    person.smile.scale.y = sad > 0.5 ? -0.8 : 1;
  }

  return {
    clock,
    makePerson,
    movePerson,
    /** Dresses everybody in the theme's colours again. */
    recolor() {
      rim.value.copy(palette.raised).lerp(palette.text, 0.55).multiplyScalar(1.15);
      people.forEach(({ wears }) => dress(wears));
    },
  };
}
