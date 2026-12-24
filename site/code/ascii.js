/**
 * A tiny 3D renderer that draws with characters instead of pixels, after the famous
 * spinning donut. A scene has a `shape(x, y, z)`, which gives the distance to its nearest
 * surface and leaves in `scene.ink` which colour that surface has.
 */
const RAMP = '.,:;i1tfLC08#@';
/** How wide a character is for its height. */
export const CELL = 0.6;
const DISTANCE = 6;
const REACH = 1.75;

export function createAscii({ columns, rows, inks, view = 1.4 }) {
  const count = columns * rows;
  const letters = new Array(count);
  const colours = new Uint8Array(count);
  const tall = view;
  const wide = (view * columns * CELL) / rows;

  /** Writes one character by hand, over whatever is there. */
  function put(column, row, letter, ink) {
    const [c, r] = [Math.round(column), Math.round(row)];
    if (c < 0 || r < 0 || c >= columns || r >= rows) return;
    letters[r * columns + c] = letter;
    colours[r * columns + c] = ink;
  }

  /** Draws the scene turned and tilted, then lets `over(put)` write on top of it. */
  function draw(scene, { turn, tilt, light = 1 }, over) {
    const [ct, st, cy, sy] = [Math.cos(tilt), Math.sin(tilt), Math.cos(turn), Math.sin(turn)];
    // From the camera's space into the object's own.
    const into = (x, y, z) => {
      const deep = z * ct - y * st;
      return [x * cy - deep * sy, y * ct + z * st, x * sy + deep * cy];
    };
    const [ox, oy, oz] = into(0, 0, DISTANCE);
    const [lx, ly, lz] = into(-0.42, 0.74, 0.52);
    const [ex, ey, ez] = into(-0.2, 0.42, 0.885);
    const { shape } = scene;

    for (let r = 0; r < rows; r += 1) {
      const v = (1 - ((r + 0.5) / rows) * 2) * tall;
      for (let c = 0; c < columns; c += 1) {
        const at = r * columns + c;
        letters[at] = ' ';
        const u = (((c + 0.5) / columns) * 2 - 1) * wide;
        // Rays that pass the object by at a distance cost nothing.
        const room = REACH * REACH - u * u - v * v;
        if (room < 0) continue;
        const long = Math.sqrt(u * u + v * v + DISTANCE * DISTANCE);
        const [px, py, pz] = [u / long, v / long, -DISTANCE / long];
        const deep = pz * ct - py * st;
        const [dx, dy, dz] = [px * cy - deep * sy, py * ct + pz * st, px * sy + deep * cy];
        const until = DISTANCE + Math.sqrt(room);
        let far = 2 * DISTANCE - until;
        let gap = 1;
        for (let i = 0; i < 44 && far < until; i += 1) {
          gap = shape(ox + dx * far, oy + dy * far, oz + dz * far);
          if (gap < 0.006) break;
          far += gap * 0.92;
        }
        if (gap >= 0.02) continue;
        const [x, y, z] = [ox + dx * far, oy + dy * far, oz + dz * far];
        shape(x, y, z);
        const { ink, gain = 1 } = scene;
        // Which way the surface faces.
        const e = 0.012;
        const a = shape(x + e, y - e, z - e);
        const b = shape(x - e, y - e, z + e);
        const g = shape(x - e, y + e, z - e);
        const h = shape(x + e, y + e, z + e);
        let [nx, ny, nz] = [a - b - g + h, g + h - a - b, b - a - g + h];
        const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= size;
        ny /= size;
        nz /= size;
        const facing = Math.max(0, nx * lx + ny * ly + nz * lz);
        const shine = Math.max(0, nx * ex + ny * ey + nz * ez) ** 26;
        const level = (0.1 + facing * 0.72 + shine * 0.75) * gain * light;
        letters[at] = RAMP[Math.min(RAMP.length - 1, Math.floor(level * RAMP.length))];
        colours[at] = ink;
      }
    }
    over?.(put);
  }

  /** The picture as text, with only the characters of one colour. */
  function textOf(ink) {
    let text = '';
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < columns; c += 1) {
        const at = r * columns + c;
        text += colours[at] === ink ? letters[at] : ' ';
      }
      text += '\n';
    }
    return text;
  }

  return { columns, rows, inks, draw, textOf };
}

/* ---- Scenes ---- */

// Math.hypot is many times slower than this.
const length = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);

/** The bolt from the logo. */
const BOLT = [
  [0.144, 0.49],
  [-0.235, -0.052],
  [-0.026, -0.026],
  [-0.17, -0.51],
  [0.248, 0.105],
  [0.039, 0.078],
];

/** The distance to the outline of a polygon: less than 0 inside it. */
function polygon(points, x, y) {
  let best = Infinity;
  let sign = 1;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    const [ex, ey] = [bx - ax, by - ay];
    const [wx, wy] = [x - ax, y - ay];
    const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    best = Math.min(best, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
    const [p, q, s] = [y >= ay, y < by, ex * wy > ey * wx];
    if ((p && q && s) || (!p && !q && !s)) sign = -sign;
  }
  return sign * Math.sqrt(best);
}

export const RED = 0;
export const GOLD = 1;
export const STEEL = 2;
export const WHITE = 3;

/** The logo's bolt, cut out of thick metal. */
export const boltScene = () => {
  const grow = 2.55;
  return {
    ink: GOLD,
    shape(x, y, z) {
      const flat = polygon(BOLT, x / grow, y / grow) * grow;
      const deep = Math.abs(z) - 0.2;
      const out = length(Math.max(flat, 0), Math.max(deep, 0));
      return Math.min(Math.max(flat, deep), 0) + out - 0.05;
    },
  };
};

/** A big button on a box. `press` pushes its cap down, from 0 to 1. */
export function buzzerScene() {
  const scene = {
    ink: RED,
    gain: 1,
    press: 0,
    isLit: false,
    shape(x, y, z) {
      const round = length(x, z);
      const box =
        length(
          Math.max(Math.abs(x) - 0.98, 0),
          Math.max(Math.abs(y + 0.74) - 0.24, 0),
          Math.max(Math.abs(z) - 0.98, 0),
        ) - 0.09;
      const collar = length(round - 0.82, y + 0.36) - 0.15;
      const up = y + 0.4 + scene.press * 0.24;
      const cap = (length(x / 0.72, up / 0.92, z / 0.72) - 1) * 0.7;
      scene.gain = 1;
      if (cap <= box && cap <= collar) {
        // The bolt is printed on top of the cap.
        const isBolt = up > 0.55 && polygon(BOLT, x / 1.05, -z / 1.05) < 0;
        scene.ink = isBolt ? WHITE : RED;
        scene.gain = (isBolt ? 1.5 : 1.05) * (scene.isLit ? 1.35 : 1);
        return cap;
      }
      if (collar <= box) {
        scene.ink = GOLD;
        return collar;
      }
      scene.ink = STEEL;
      scene.gain = 0.8;
      return box;
    },
  };
  return scene;
}
