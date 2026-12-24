import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Small helpers to model smooth shapes in code. */

export const clamp01 = (value) => Math.min(1, Math.max(0, value));
export const ramp = (value, from, to) => clamp01((value - from) / (to - from));
export const smooth = (x) => x * x * (3 - 2 * x);
export const rise = (value, from, to) => smooth(ramp(value, from, to));

/**
 * A surface through the points `at(u, v)`, both 0 to 1. `v` runs upwards and `u`
 * to the right as seen from outside; a wrapped surface closes on itself.
 */
export function surface(columns, rows, at, wrap = true) {
  const points = [];
  const uvs = [];
  const index = [];
  const across = wrap ? columns : columns + 1;
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i < across; i += 1) {
      points.push(...at(i / columns, j / rows));
      uvs.push(i / columns, j / rows);
    }
  }
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < columns; i += 1) {
      const a = j * across + i;
      const b = j * across + ((i + 1) % across);
      index.push(a, b, a + across, b, b + across, a + across);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The ring at `at` (0 to 1) along `rings`, on a smooth curve through all of them. */
function ringAt(rings, at) {
  const place = clamp01(at) * (rings.length - 1);
  const i = Math.min(rings.length - 2, Math.floor(place));
  const t = place - i;
  const [a, b, c, d] = [rings[Math.max(0, i - 1)], rings[i], rings[i + 1], rings[i + 2]];
  const end = d || c;
  return [0, 1, 2, 3, 4].map((k) => {
    const [p, q, r, s] = [a[k] || 0, b[k] || 0, c[k] || 0, end[k] || 0];
    return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
  });
}

/**
 * A tube through `rings`, from the bottom up: height, half width, half depth,
 * and how far the ring sits forwards and to the side.
 */
export function loft(rings, { around = 24, steps = 3 } = {}) {
  const rows = (rings.length - 1) * steps;
  return surface(around, rows, (u, v) => {
    const [y, wide, deep, forward, aside] = ringAt(rings, v);
    const angle = u * Math.PI * 2;
    return [aside + Math.sin(angle) * wide, y, forward + Math.cos(angle) * deep];
  });
}

/** A ball whose every point is moved by `shape(x, y, z)`. */
export const sculpt = (shape, columns = 32, rows = 22) =>
  surface(columns, rows, (u, v) => {
    const around = (u * 2 - 1) * Math.PI;
    const down = (1 - v) * Math.PI;
    const out = Math.sin(down);
    return shape(out * Math.sin(around), Math.cos(down), out * Math.cos(around));
  });

export const ball = (size, at = [0, 0, 0], columns = 20, rows = 14) =>
  sculpt(
    (x, y, z) => [x * size[0] + at[0], y * size[1] + at[1], z * size[2] + at[2]],
    columns,
    rows,
  );

/** A round line through `points`. */
export function line(points, thickness, { steps = 24, sides = 8, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((point) => new THREE.Vector3(...point)),
    closed,
  );
  return new THREE.TubeGeometry(curve, steps, thickness, sides, closed);
}

/** The bolt from the logo, `tall` high. */
export const boltShape = (tall) =>
  new THREE.Shape(
    [
      [0.144, 0.49],
      [-0.235, -0.052],
      [-0.026, -0.026],
      [-0.17, -0.51],
      [0.248, 0.105],
      [0.039, 0.078],
    ].map(([x, y]) => new THREE.Vector2(x * tall, y * tall)),
  );

/** Marks which part of a figure a shape is, so one material can colour them all. */
export function markPart(geometry, part) {
  geometry.deleteAttribute('uv');
  const marked = geometry.index ? geometry : mergeVertices(geometry);
  const { count } = marked.attributes.position;
  marked.setAttribute(
    'part',
    new THREE.Float32BufferAttribute(new Float32Array(count).fill(part), 1),
  );
  return marked;
}

/** Joins shapes into one, so that they are drawn in one go. */
export function join(shapes) {
  const joined = mergeGeometries(shapes);
  shapes.forEach((shape) => shape.dispose());
  return joined;
}

/** A flat panel with round corners, bent towards the viewer at its sides. */
export function bentPanel(width, height, { corner = 0.2, bend = 16, columns = 48, z = 0 } = {}) {
  const points = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i <= columns; i += 1) {
    // Columns crowd together at the corners, where the outline turns.
    const t = (i / columns) * 2 - 1;
    const x = (Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.8) * width) / 2;
    const over = Math.max(0, Math.abs(x) - (width / 2 - corner));
    const half = height / 2 - corner + Math.sqrt(Math.max(0, corner ** 2 - over ** 2));
    for (const side of [-1, 1]) {
      points.push(x, side * half, z + (x * x) / (2 * bend));
      uvs.push(x / width + 0.5, (side * half) / height + 0.5);
    }
    if (i < columns) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The outline of such a panel as a round frame. */
export function bentFrame(width, height, thickness, { corner = 0.2, bend = 16, z = 0 } = {}) {
  const points = [];
  const [w, h] = [width / 2 - corner, height / 2 - corner];
  const turn = (cx, cy, from) => {
    for (let i = 0; i <= 6; i += 1) {
      const angle = from + (i / 6) * (Math.PI / 2);
      points.push([cx + Math.cos(angle) * corner, cy + Math.sin(angle) * corner]);
    }
  };
  const run = (from, to, count) => {
    for (let i = 1; i < count; i += 1) {
      const t = i / count;
      points.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
    }
  };
  turn(w, h, 0);
  run([w, h + corner], [-w, h + corner], 24);
  turn(-w, h, Math.PI / 2);
  run([-w - corner, h], [-w - corner, -h], 10);
  turn(-w, -h, Math.PI);
  run([-w, -h - corner], [w, -h - corner], 24);
  turn(w, -h, Math.PI * 1.5);
  run([w + corner, -h], [w + corner, h], 10);
  return line(
    points.map(([x, y]) => [x, y, z + (x * x) / (2 * bend)]),
    thickness,
    { steps: 260, sides: 10, closed: true },
  );
}
