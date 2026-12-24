import * as THREE from 'three';

/**
 * Duct tape: what its cloth looks like, strips that bend, curl and tear, and the roll
 * that they come from.
 */

/** A number from 0 to 1 that is always the same for the same `n`. */
export const chance = (n) => {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/* ---- The cloth ---- */

/** Fills the canvas with silver tape. Its threads are `height / 24` apart. */
export function paintTape(ctx, width, height, seed = 0) {
  const sheen = ctx.createLinearGradient(0, 0, 0, height);
  [
    [0, '#8a8f97'],
    [0.045, '#b3b7bd'],
    [0.3, '#c9ccd1'],
    [0.64, '#bdc1c7'],
    [0.955, '#aaaeb5'],
    [1, '#83888f'],
  ].forEach(([at, color]) => sheen.addColorStop(at, color));
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);
  const thread = height / 24;
  for (let i = 0; i * thread < width; i += 1) {
    ctx.fillStyle = `rgba(30, 35, 46, ${0.05 + chance(i + seed) * 0.09})`;
    ctx.fillRect(i * thread, 0, thread * 0.34, height);
    ctx.fillStyle = `rgba(255, 255, 255, ${chance(i * 2.3 + seed) * 0.12})`;
    ctx.fillRect((i + 0.42) * thread, 0, thread * 0.3, height);
  }
  for (let i = 0; i < 24; i += 1) {
    ctx.fillStyle = `rgba(30, 35, 46, ${0.04 + chance(i * 1.7 + seed) * 0.08})`;
    ctx.fillRect(0, i * thread, width, thread * 0.3);
  }
  // Creases run across it: each a dark line with light beside it.
  ctx.lineCap = 'round';
  for (let i = 0; i * height * 0.7 < width; i += 1) {
    const x = (i + chance(i * 4.1 + seed)) * height * 0.7;
    const lean = (chance(i * 9.7 + seed) - 0.5) * height * 0.9;
    const wide = height * (0.012 + chance(i * 3.3 + seed) * 0.02);
    for (const [color, aside] of [
      [`rgba(38, 43, 54, ${0.12 + chance(i * 6.1) * 0.2})`, 0],
      ['rgba(255, 255, 255, 0.34)', wide * 1.3],
    ]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide;
      ctx.beginPath();
      ctx.moveTo(x + aside, -height * 0.05);
      ctx.quadraticCurveTo(x + aside + lean * 0.9, height * 0.5, x + aside + lean, height * 1.05);
      ctx.stroke();
    }
  }
}

/** The size, up to `size`, at which the widest of these lines fits into `room`. */
export function sizeForAll(ctx, texts, { size, room, pen }) {
  ctx.font = `${pen.weight} ${size}px ${pen.family}`;
  const widest = Math.max(...texts.map((text) => ctx.measureText(text).width));
  return size * Math.min(1, room / widest);
}

/** Writes a line around `x`, `y` with a marker pen: no two letters sit quite the same. */
export function writeWithMarker(ctx, text, { x, y, size, pen, seed = 0 }) {
  ctx.font = `${pen.weight} ${size}px ${pen.family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ends = Array.from(text, (_, i) => ctx.measureText(text.slice(0, i + 1)).width);
  const start = x - ends.at(-1) / 2;
  [...text].forEach((letter, i) => {
    ctx.save();
    ctx.translate(
      start + ((ends[i - 1] || 0) + ends[i]) / 2,
      y + (chance(i * 3.7 + seed) - 0.5) * size * 0.08,
    );
    ctx.rotate((chance(i * 5.3 + seed) - 0.5) * 0.08);
    ctx.fillStyle = `rgba(14, 16, 24, ${0.9 + chance(i * 2.9 + seed) * 0.1})`;
    ctx.fillText(letter, 0, 0);
    ctx.restore();
  });
}

/** The raised threads of the cloth, one tile of them. */
function weave(track) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      const over = (i + j) % 2;
      ctx.fillStyle = over ? '#d8d8d8' : '#a8a8a8';
      ctx.fillRect(i * 16 + 1, j * 16 + 4, 14, 8);
      ctx.fillStyle = over ? '#606060' : '#e0e0e0';
      ctx.fillRect(i * 16 + 4, j * 16 + 1, 8, over ? 3 : 14);
    }
  }
  const texture = track(new THREE.CanvasTexture(canvas));
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

export function createTapes({ track, standard, canvasTexture }) {
  const cloth = weave(track);

  /** Tape with this picture on it, `times` as long as it is wide. */
  function material(map, times, options) {
    const bumpMap = cloth.clone();
    bumpMap.repeat.set(times * 6, 6);
    return standard({
      map,
      bumpMap: track(bumpMap),
      bumpScale: 0.9,
      metalness: 0.45,
      roughness: 0.4,
      side: THREE.DoubleSide,
      ...options,
    });
  }

  const plain = canvasTexture(1024, 128);
  paintTape(plain.ctx, 1024, 128, 4);
  plain.texture.wrapS = THREE.RepeatWrapping;
  const silver = material(plain.texture, 8);

  /**
   * A strip made of a grid of points. `ends` is where it begins and ends along the tape,
   * and `tears` how far every row sticks out there. Moves with `bend`.
   */
  function strip({
    look = silver,
    columns = 40,
    rows = 10,
    ends = [0, 1],
    tears = [],
    // How often the picture repeats along the whole tape.
    repeat = 1,
  } = {}) {
    const across = rows + 1;
    const count = (columns + 1) * across;
    const geometry = track(new THREE.BufferGeometry());
    const vectors = () =>
      new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const position = vectors();
    const normal = vectors();
    const along = new Float32Array(count);
    const uvs = new Float32Array(count * 2);
    const index = [];
    for (let i = 0; i <= columns; i += 1) {
      for (let j = 0; j <= rows; j += 1) {
        const k = i * across + j;
        const from = ends[0] + (tears[0]?.[j] || 0);
        const to = ends[1] + (tears[1]?.[j] || 0);
        along[k] = from + ((to - from) * i) / columns;
        uvs[k * 2] = along[k] * repeat;
        uvs[k * 2 + 1] = j / rows;
        if (i < columns && j < rows)
          index.push(k, k + across, k + 1, k + across, k + across + 1, k + 1);
      }
    }
    geometry.setAttribute('position', position);
    geometry.setAttribute('normal', normal);
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, look);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const spot = new THREE.Vector3();
    return {
      mesh,
      /** Moves every point to where `at(u, v, into)` says it is. */
      bend(at) {
        const p = position.array;
        const n = normal.array;
        for (let k = 0; k < count; k += 1) {
          at(along[k], (k % across) / rows, spot);
          p[k * 3] = spot.x;
          p[k * 3 + 1] = spot.y;
          p[k * 3 + 2] = spot.z;
        }
        for (let i = 0; i <= columns; i += 1) {
          for (let j = 0; j <= rows; j += 1) {
            const west = (Math.max(0, i - 1) * across + j) * 3;
            const east = (Math.min(columns, i + 1) * across + j) * 3;
            const south = (i * across + Math.max(0, j - 1)) * 3;
            const north = (i * across + Math.min(rows, j + 1)) * 3;
            const ax = p[east] - p[west];
            const ay = p[east + 1] - p[west + 1];
            const az = p[east + 2] - p[west + 2];
            const bx = p[north] - p[south];
            const by = p[north + 1] - p[south + 1];
            const bz = p[north + 2] - p[south + 2];
            const x = ay * bz - az * by;
            const y = az * bx - ax * bz;
            const z = ax * by - ay * bx;
            const long = Math.sqrt(x * x + y * y + z * z);
            const k = (i * across + j) * 3;
            n[k] = long > 1e-9 ? x / long : 0;
            n[k + 1] = long > 1e-9 ? y / long : 0;
            n[k + 2] = long > 1e-9 ? z / long : 1;
          }
        }
        position.needsUpdate = true;
        normal.needsUpdate = true;
      },
    };
  }

  /** The two halves of a strip that will tear at `cut`, along the same ragged edge. */
  function halves({ cut = 0.5, ragged = 0.02, tips = [0, 0], rows = 10, seed = 1, ...options }) {
    const edge = (n, deep) =>
      Array.from({ length: rows + 1 }, (_, j) => {
        const tooth = (j % 2 ? 1 : -1) * (0.35 + 0.65 * chance(n + j * 3.1));
        return (tooth * 0.55 + (chance(n * 2 + j) - 0.5)) * deep;
      });
    const middle = edge(seed, ragged);
    return [
      strip({ ...options, rows, ends: [0, cut], tears: [edge(seed + 9, tips[0]), middle] }),
      strip({ ...options, rows, ends: [cut, 1], tears: [middle, edge(seed + 5, tips[1])] }),
    ];
  }

  /* ---- The roll ---- */

  let sides = null;
  let card = null;
  function rollLook() {
    if (sides) return;
    const { ctx, texture } = canvasTexture(256, 256);
    ctx.translate(128, 128);
    const shine = ctx.createConicGradient(0.4, 0, 0);
    for (let i = 0; i <= 8; i += 1)
      shine.addColorStop(i / 8, ['#7e838b', '#c3c7cd', '#8f949c', '#b2b6bd'][i % 4]);
    ctx.fillStyle = shine;
    ctx.fillRect(-128, -128, 256, 256);
    // Layer on layer of tape.
    for (let r = 40; r < 128; r += 2.6) {
      ctx.strokeStyle = `rgba(32, 36, 46, ${0.1 + chance(r) * 0.3})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    sides = standard({ map: texture, metalness: 0.3, roughness: 0.5 });
    card = standard({ color: 0xb98a56, metalness: 0, roughness: 0.85 });
  }

  /**
   * A roll of tape, `width` high along its axis (y). Turning `spin` rolls it.
   */
  function roll({ radius, width }) {
    rollLook();
    const group = new THREE.Group();
    const spin = new THREE.Group();
    group.add(spin);
    const hole = radius * 0.56;
    const add = (geometry, look) => {
      const part = new THREE.Mesh(track(geometry), look);
      part.castShadow = true;
      part.receiveShadow = true;
      spin.add(part);
      return part;
    };
    const lathe = (points) =>
      new THREE.LatheGeometry(
        points.map(([x, y]) => new THREE.Vector2(x, y)),
        48,
      );
    const half = width / 2;
    const round = width * 0.03;
    add(
      lathe([
        [radius - round, -half],
        [radius, -half + round],
        [radius, half - round],
        [radius - round, half],
      ]),
      silver,
    );
    for (const side of [-1, 1]) {
      const ring = add(new THREE.RingGeometry(hole, radius - round, 48), sides);
      ring.rotation.x = (-side * Math.PI) / 2;
      ring.position.y = side * half;
    }
    const thick = radius * 0.07;
    add(
      lathe([
        [hole - thick, -half * 1.03],
        [hole, -half * 1.03],
        [hole, half * 1.03],
        [hole - thick, half * 1.03],
        [hole - thick, -half * 1.03],
      ]),
      card,
    );
    return { group, spin, radius };
  }

  return { material, silver, halves, roll };
}
