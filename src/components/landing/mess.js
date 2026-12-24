import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { APART } from '../stage/floor.js';
import { clamp01, line, ramp, smooth } from '../stage/shapes.js';
import { MESS, SPARE_PEN, TAPED_WORDS, loadMarker } from './story.js';
import { chance, createTapes, paintTape, sizeForAll, writeWithMarker } from './tape.js';

/**
 * How quiz nights are usually run: a dull room, and a laptop, a whiteboard and a buzzer held
 * together with duct tape. A roll of it runs across and sticks them down, and then writes the
 * line itself over the whole picture. In the end the tape tears, it all flies apart, the light
 * goes out, and in the dark the real show begins.
 *
 * Everything is a plain function of the time, so any moment can be drawn by itself.
 */

const WALL = -1.02;
const TOP = 0.86;
const FACE = "'Onest Variable', sans-serif";
// How wide the longest line on the tape is, in parts of the size of the marker's letters.
const LONGEST = [21.3, 16.1];
// How far in front of the camera the words are stuck.
const NEAR = 2;

/** Time slows down just after the tape gives way: how much has passed `since` then. */
const flow = (() => {
  const speeds = [
    [0, 1.2],
    [0.1, 1.2],
    [0.22, 0.34],
    [0.52, 0.34],
    [0.85, 1.5],
    [9, 1.5],
  ];
  const passed = [0];
  for (let i = 1; i <= 300; i += 1) {
    const at = i / 120;
    const k = speeds.findIndex(([from]) => from > at);
    const [[a, slow], [b, fast]] = [speeds[k - 1], speeds[k]];
    passed.push(passed[i - 1] + (slow + ((fast - slow) * (at - a)) / (b - a)) / 120);
  }
  return (since) => {
    const at = Math.min(299, Math.max(0, since) * 120);
    const i = Math.floor(at);
    return passed[i] + (passed[i + 1] - passed[i]) * (at - i);
  };
})();

/* ---- What is written on things ---- */

/** The slides, as every quiz master knows them. */
function paintSlides({ ctx, width, height }) {
  ctx.setTransform(width / 380, 0, 0, height / 240, 0, 0);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 380, 240);
  ctx.fillStyle = '#c8502d';
  ctx.fillRect(0, 0, 380, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 26px ${FACE}`;
  ctx.fillText('Quiz_final_v3_NEW.pptx', 20, 27);
  ctx.strokeStyle = '#a9afbb';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.strokeRect(20, 68, 340, 50);
  ctx.setLineDash([]);
  ctx.fillStyle = '#23262e';
  ctx.font = `600 28px ${FACE}`;
  ctx.fillText('Q3. Click to add title', 32, 94);
  ctx.fillStyle = '#b9bec8';
  for (const [y, wide] of [
    [140, 250],
    [168, 196],
    [196, 226],
  ]) {
    ctx.beginPath();
    ctx.roundRect(32, y, wide, 14, 4);
    ctx.fill();
  }
}

/** Scores that nobody can read any more. */
function paintBoard({ ctx, width, height }) {
  ctx.setTransform(width / 408, 0, 0, height / 264, width / 2, height / 2 - 6);
  ctx.fillStyle = '#f7f7f2';
  ctx.fillRect(-210, -150, 420, 300);
  // What was wiped off it last time.
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(80, 96, 130, 0.1)';
  ctx.lineWidth = 26;
  ctx.stroke(new Path2D('M-150 90 c60 -30 120 10 180 -20 s90 -30 130 10'));
  ctx.stroke(new Path2D('M-120 -10 c50 20 90 -20 150 0'));
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#2358c5';
  ctx.stroke(new Path2D('M-170 -92 h96 M-172 -78 c30 -5 60 4 96 -2'));
  ctx.stroke(
    new Path2D('M-168 -26 v46 M-148 -28 v46 M-128 -26 v46 M-108 -28 v46 M-178 14 L-96 -22'),
  );
  ctx.stroke(new Path2D('M-168 60 v46 M-148 58 v46'));
  ctx.strokeStyle = '#d0352c';
  ctx.stroke(new Path2D('M20 -92 h110 M22 -78 c34 -5 70 4 108 -2'));
  ctx.stroke(new Path2D('M26 -26 v46 M46 -28 v46 M66 -26 v46'));
  ctx.stroke(new Path2D('M24 78 q14 -26 26 0 t26 0 t26 0 t26 0 t26 0 M28 96 L156 54'));
}

function paintKeys({ ctx, width, height }) {
  ctx.fillStyle = '#30353f';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#14171d';
  const wide = width / 14;
  for (let row = 0; row < 5; row += 1) {
    for (let i = 0; i < 13; i += 1) {
      const x = wide * (0.5 + i) + 2;
      const y = height * 0.05 + row * wide * 0.94;
      if (row === 4 && i > 3 && i < 9) continue;
      ctx.beginPath();
      ctx.roundRect(x, y, wide - 5, wide * 0.94 - 5, 4);
      ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.roundRect(wide * 4.5 + 2, height * 0.05 + 4 * wide * 0.94, wide * 5 - 5, wide * 0.94 - 5, 4);
  ctx.fill();
  ctx.fillStyle = '#262a33';
  ctx.beginPath();
  ctx.roundRect(width * 0.35, height * 0.68, width * 0.3, height * 0.27, 6);
  ctx.fill();
}

export function createMess(arena) {
  const { scene, camera, size, standard, canvasTexture, track } = arena;
  const group = new THREE.Group();
  scene.add(group);
  const tapes = createTapes(arena);
  const add = (geometry, look, parent, at = [0, 0, 0], shadow = true) => {
    const item = new THREE.Mesh(track(geometry), look);
    item.position.set(...at);
    item.castShadow = shadow;
    item.receiveShadow = true;
    parent.add(item);
    return item;
  };
  const box = (x, y, z, round = 0.02) => new RoundedBoxGeometry(x, y, z, 2, round);

  /* ---- The room ---- */
  const plaster = canvasTexture(512, 512);
  plaster.ctx.fillStyle = '#e4e4e4';
  plaster.ctx.fillRect(0, 0, 512, 512);
  // Old stains, soft at their edges.
  for (let i = 0; i < 150; i += 1) {
    const tone = chance(i) > 0.5 ? '50, 50, 50' : '255, 255, 255';
    const [x, y] = [chance(i * 5) * 512, chance(i * 7) * 512];
    const wide = 10 + chance(i * 11) * 80;
    const stain = plaster.ctx.createRadialGradient(0, 0, 0, 0, 0, wide);
    stain.addColorStop(0, `rgba(${tone}, ${0.05 + chance(i * 3) * 0.13})`);
    stain.addColorStop(1, `rgba(${tone}, 0)`);
    plaster.ctx.fillStyle = stain;
    // What runs over one edge comes back in at the other, so that no seam shows.
    for (const left of [x - 512, x, x + 512]) {
      for (const top of [y - 512, y, y + 512]) {
        plaster.ctx.setTransform(1, 0, 0, 1, left, top);
        plaster.ctx.fillRect(-wide, -wide, wide * 2, wide * 2);
      }
    }
  }
  plaster.texture.wrapS = plaster.texture.wrapT = THREE.RepeatWrapping;
  plaster.texture.repeat.set(4, 2);
  const paint = (color, roughness = 0.9) =>
    standard({ color, map: plaster.texture, metalness: 0, roughness });
  add(new THREE.PlaneGeometry(18, 9), paint(0xa79d88), group, [0, 5.82, WALL], false);
  add(new THREE.PlaneGeometry(18, 1.32), paint(0x4e6a6e, 0.55), group, [0, 0.66, WALL], false);
  add(box(18, 0.05, 0.03, 0.01), standard({ color: 0x2c3a3c }), group, [0, 1.33, WALL], false);
  const ground = add(new THREE.PlaneGeometry(18, 12), paint(0x4a443d, 0.7), group, [0, 0, 4]);
  ground.rotation.x = -Math.PI / 2;

  /* ---- The things on the table ---- */

  /**
   * Something that drops in, gets taped down and is flung away in the end. What is in it
   * is placed in the room's own measures. `lands` is when and how it comes down, `flies`
   * its speed and its spin when everything breaks.
   */
  const bodies = [];
  function body(pivot, lands, flies) {
    const outer = new THREE.Group();
    const inner = new THREE.Group();
    inner.position.set(...pivot.map((value) => -value));
    outer.position.set(...pivot);
    outer.add(inner);
    group.add(outer);
    const item = { outer, inner, pivot, lands, flies };
    bodies.push(item);
    return item;
  }
  const inside3 = (parent, at, turn = [0, 0, 0]) => {
    const part = new THREE.Group();
    part.position.set(...at);
    part.rotation.set(...turn);
    parent.inner.add(part);
    return part;
  };

  const table = body([0, 0.5, 0], null, {
    speed: [-0.2, 1.5, 0.3],
    spin: [0.7, 0.3, 0.62],
    // It is heavy and doesn't fly far, but never sinks into the floor either.
    falls: 1.5,
  });
  const wood = standard({ color: 0x8a5f3c, map: plaster.texture, metalness: 0, roughness: 0.5 });
  const steel = standard({ color: 0x6b7178, metalness: 0.8, roughness: 0.35 });
  add(box(3.34, 0.07, 1.36, 0.03), wood, table.inner, [0, TOP - 0.035, -0.02]);
  add(box(3.36, 0.03, 1.38, 0.012), steel, table.inner, [0, TOP - 0.055, -0.02]);
  for (const [x, z] of [
    [-1.42, 0.5],
    [-1.42, -0.55],
    [1.42, -0.55],
  ])
    add(
      line(
        [
          [x * 0.95, TOP - 0.06, z],
          [x, 0, z * 1.08],
        ],
        0.03,
        { steps: 1 },
      ),
      steel,
      table.inner,
    );
  // The fourth leg has already been mended once.
  add(
    line(
      [
        [1.35, TOP - 0.06, 0.5],
        [1.33, 0.52, 0.55],
      ],
      0.03,
      { steps: 1 },
    ),
    steel,
    table.inner,
  );
  add(
    line(
      [
        [1.4, 0.5, 0.5],
        [1.5, 0, 0.52],
      ],
      0.03,
      { steps: 1 },
    ),
    steel,
    table.inner,
  );
  const bandage = add(
    new THREE.CylinderGeometry(0.068, 0.074, 0.25, 9, 3),
    tapes.silver,
    table.inner,
    [1.365, 0.51, 0.525],
  );
  bandage.rotation.z = 0.1;

  const board = body(
    [0.5, 1.6, -0.727],
    { at: MESS.board, tilt: [0.12, 0, -0.3], hops: [[0.1, 0.18]] },
    { speed: [2.2, 3.6, 2.7], spin: [-2.6, 1.2, -2.6] },
  );
  const boardIn = inside3(board, [0.5, 1.6, -0.727], [-0.3, 0, -0.055]);
  const alloy = standard({ color: 0x8f959d, metalness: 0.3, roughness: 0.6 });
  add(box(2.44, 1.6, 0.05), alloy, boardIn);
  const scribbles = canvasTexture(1224, 792);
  paintBoard(scribbles);
  add(
    new THREE.PlaneGeometry(2.3, 1.46),
    standard({ map: scribbles.texture, metalness: 0, roughness: 0.75 }),
    boardIn,
    [0, 0.01, 0.027],
    false,
  );
  add(box(0.9, 0.035, 0.12, 0.015), alloy, boardIn, [0.1, -0.79, 0.07]);
  const pens = [
    [0x2358c5, -0.12, [1.1, 4.6, 3.4], [6, 9, 3]],
    [0xd0352c, 0.22, [2.4, 5.2, 2.2], [-8, 5, 6]],
  ].map(([color, x, speed, spin]) => {
    const at = boardIn.localToWorld(new THREE.Vector3(x, -0.745, 0.08));
    const pen = body(at.toArray(), { at: MESS.board, tilt: [0, 0, 0], hops: [[0.16, 0.22]] }, null);
    pen.flies = { speed, spin };
    const look = standard({ color, metalness: 0, roughness: 0.4 });
    const stick = add(new THREE.CapsuleGeometry(0.026, 0.24, 4, 12), look, pen.outer);
    stick.rotation.z = Math.PI / 2;
    return pen;
  });

  const laptop = body(
    [-0.72, 1.2, 0.1],
    { at: MESS.laptop, tilt: [0.35, 0, 0.5], hops: [[0.12, 0.2]] },
    { speed: [-2.5, 4.2, 2.2], spin: [2.4, -2.1, 2.8] },
  );
  const laptopIn = inside3(laptop, [-0.72, TOP + 0.028, 0.2], [0, 0.16, 0]);
  const shell = standard({ color: 0x3a404b, metalness: 0.55, roughness: 0.42 });
  add(box(1.44, 0.055, 0.94, 0.025), shell, laptopIn);
  const keys = canvasTexture(768, 500);
  paintKeys(keys);
  const board2 = add(
    new THREE.PlaneGeometry(1.34, 0.84),
    standard({ map: keys.texture, metalness: 0.2, roughness: 0.6 }),
    laptopIn,
    [0, 0.029, 0],
    false,
  );
  board2.rotation.x = -Math.PI / 2;
  const lid = new THREE.Group();
  lid.position.set(0, 0.03, -0.45);
  laptopIn.add(lid);
  add(box(1.44, 0.95, 0.045), shell, lid, [0, 0.475, 0]);
  const slides = canvasTexture(1216, 768);
  paintSlides(slides);
  const screen = track(new THREE.MeshBasicMaterial({ map: slides.texture }));
  add(new THREE.PlaneGeometry(1.33, 0.84), screen, lid, [0, 0.48, 0.0235], false);

  const buzzer = body(
    [0.98, 1.0, 0.28],
    {
      at: MESS.buzzer,
      tilt: [0.5, 0, -0.6],
      hops: [
        [0.3, 0.26],
        [0.08, 0.14],
      ],
    },
    { speed: [0.1, 4.6, 4.4], spin: [5.4, 0.8, -3.2] },
  );
  const buzzerIn = inside3(buzzer, [0.98, TOP, 0.28]);
  const black = standard({ color: 0x15171c, metalness: 0.2, roughness: 0.45 });
  const outline = (points) =>
    new THREE.LatheGeometry(
      points.map(([x, y]) => new THREE.Vector2(x, y)),
      56,
    );
  add(
    outline([
      [0.001, 0],
      [0.38, 0],
      [0.4, 0.02],
      [0.39, 0.11],
      [0.36, 0.15],
      [0.001, 0.15],
    ]),
    black,
    buzzerIn,
  );
  const plastic = standard({ color: 0xc91d1a, metalness: 0, roughness: 0.16 });
  const dome = Array.from({ length: 13 }, (_, i) => {
    const turn = (i / 12) * (Math.PI / 2);
    return [Math.max(0.001, Math.cos(turn) * 0.29), 0.14 + Math.sin(turn) * 0.23];
  });
  add(outline(dome), plastic, buzzerIn);
  // Its cable runs to the laptop, in a hurry.
  add(
    line(
      [
        [0.62, TOP + 0.04, 0.36],
        [0.46, TOP + 0.015, 0.52],
        [0.24, TOP + 0.015, 0.4],
        [0.16, TOP + 0.015, 0.16],
        [0.02, TOP + 0.03, 0.02],
      ],
      0.015,
      { steps: 36 },
    ),
    black,
    buzzer.inner,
  );

  /* ---- Dust ---- */
  const dust = { clock: { value: 0 }, broke: { value: -1 }, tall: { value: 700 } };
  {
    const puffs = [
      // Where, when, how wide and how many. The last two rise as it all breaks.
      [[0.5, TOP + 0.03, -0.45], MESS.board, 1.3, 26],
      [[-0.72, TOP + 0.03, 0.3], MESS.laptop, 0.85, 20],
      [[0.98, TOP + 0.03, 0.3], MESS.buzzer, 0.45, 14],
      [[0, 0.3, 0.2], 100, 2, 34],
    ];
    const from = [];
    const way = [];
    puffs.forEach(([[x, y, z], at, wide, count], k) => {
      for (let i = 0; i < count; i += 1) {
        const n = k * 100 + i;
        const turn = chance(n) * Math.PI * 2;
        const out = 0.4 + chance(n * 3) * 0.6;
        from.push(x + Math.cos(turn) * wide * out, y, z + Math.sin(turn) * 0.4 * out, at);
        way.push(Math.cos(turn) * out * 2.6, 0.3 + chance(n * 5) * 1.3, Math.sin(turn) * out * 2.2);
        way.push(0.2 + chance(n * 7) * 0.4);
      }
    });
    const shape = new THREE.BufferGeometry();
    // Three.js wants positions, though the shader works them out by itself.
    shape.setAttribute('position', new THREE.Float32BufferAttribute(from.length * 0.75, 3));
    shape.setAttribute('from', new THREE.Float32BufferAttribute(from, 4));
    shape.setAttribute('way', new THREE.Float32BufferAttribute(way, 4));
    const cloud = new THREE.Points(
      track(shape),
      track(
        new THREE.ShaderMaterial({
          uniforms: dust,
          transparent: true,
          depthWrite: false,
          vertexShader: `
            uniform float clock, broke, tall;
            attribute vec4 from, way;
            varying float vLeft;
            void main() {
              float age = from.w < 50.0 ? clock - from.w : broke - 0.05;
              float t = max(age, 0.0);
              vec3 at = from.xyz + way.xyz * (1.0 - exp(-4.5 * t)) / 4.5;
              vLeft = step(0.0, age) * max(0.0, 1.0 - t / 1.25);
              vec4 view = modelViewMatrix * vec4(at, 1.0);
              gl_PointSize = tall * way.w * (0.5 + 1.7 * t) * 1.6 / -view.z;
              gl_Position = projectionMatrix * view;
            }`,
          fragmentShader: `
            varying float vLeft;
            void main() {
              float soft = smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0);
              gl_FragColor = vec4(vec3(0.62, 0.5, 0.36), soft * vLeft * vLeft * 0.2);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        }),
      ),
    );
    cloud.frustumCulled = false;
    group.add(cloud);
  }

  /* ---- The strips that hold it all together ---- */
  lid.rotation.x = -0.23;
  group.updateMatrixWorld(true);

  /** A point on the surface of `part`, and which way the surface faces there. */
  const on = (part, at, faces = [0, 0, 1]) => [
    part.localToWorld(new THREE.Vector3(...at)),
    new THREE.Vector3(...faces).transformDirection(part.matrixWorld),
  ];

  /** The way a strip takes over those points, ready to be looked up. */
  function route(stops) {
    const curve = new THREE.CatmullRomCurve3(
      stops.map(([point]) => point),
      false,
      'catmullrom',
      0.2,
    );
    const steps = 60;
    const points = [];
    const outs = [];
    const sides = [];
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      const place = curve.getUtoTmapping(u) * (stops.length - 1);
      const k = Math.min(stops.length - 2, Math.floor(place));
      const way = curve.getTangentAt(u);
      const out = stops[k][1].clone().lerp(stops[k + 1][1], place - k);
      out.addScaledVector(way, -out.dot(way)).normalize();
      points.push(curve.getPointAt(u));
      outs.push(out);
      sides.push(out.clone().cross(way));
    }
    const length = curve.getLength();
    return {
      length,
      at(u, point, out, side) {
        const place = clamp01(u) * steps;
        const k = Math.min(steps - 1, Math.floor(place));
        point.lerpVectors(points[k], points[k + 1], place - k);
        out.lerpVectors(outs[k], outs[k + 1], place - k);
        side.lerpVectors(sides[k], sides[k + 1], place - k);
      },
    };
  }

  const WIDE = 0.2;
  const room = { inner: group };
  // Over the buzzer, in front of its highest point, so that it can be seen.
  const arch = [
    [-0.7, 0.005, 0.1, [-0.1, 1, 0.1]],
    [-0.43, 0.152, 0.04, [-0.5, 0.8, 0.2]],
    ...Array.from({ length: 7 }, (_, i) => {
      const turn = Math.PI * (0.94 - (i / 6) * 0.88);
      const [x, y] = [Math.cos(turn), Math.sin(turn)];
      return [x * 0.3, 0.14 + y * 0.226, y * 0.112, [x, y * 0.92, y * 0.42]];
    }),
    [0.43, 0.152, -0.02, [0.5, 0.8, 0.2]],
    [0.7, 0.005, -0.04, [0.1, 1, 0.1]],
  ].map(([x, y, z, faces]) => [
    new THREE.Vector3(0.98 + x, TOP + y, 0.28 + z),
    new THREE.Vector3(...faces).normalize(),
  ]);
  const strips = [
    {
      ends: [room, board],
      stops: [
        on(group, [-1.16, 2.62, WALL + 0.004]),
        on(group, [-0.86, 2.47, WALL + 0.012]),
        on(boardIn, [-1.19, 0.76, 0.035]),
        on(boardIn, [-0.82, 0.55, 0.031]),
      ],
    },
    {
      ends: [board, room],
      stops: [
        on(boardIn, [0.8, 0.52, 0.031]),
        on(boardIn, [1.19, 0.75, 0.035]),
        on(group, [1.86, 2.4, WALL + 0.012]),
        on(group, [2.16, 2.52, WALL + 0.004]),
      ],
    },
    {
      ends: [board, laptop],
      stops: [
        on(boardIn, [0.16, 0.42, 0.031]),
        on(boardIn, [-0.12, 0.31, 0.034]),
        on(lid, [0.7, 0.94, 0.03]),
        on(lid, [0.55, 0.85, 0.028]),
        on(lid, [0.26, 0.68, 0.028]),
      ],
    },
    { ends: [table, table], stops: arch },
    {
      ends: [laptop, table],
      stops: [
        on(laptopIn, [-0.36, 0.033, 0.2], [0, 1, 0]),
        on(laptopIn, [-0.38, 0.033, 0.45], [0, 1, 0]),
        on(group, [-1.03, TOP + 0.006, 0.655], [0, 0.8, 0.6]),
        on(group, [-1.03, TOP - 0.05, 0.69], [0, 0.1, 1]),
        on(group, [-1.03, TOP - 0.3, 0.676], [0, 0, 1]),
      ],
    },
  ];
  let next = MESS.tape;
  strips.forEach((item, i) => {
    item.path = route(item.stops);
    const { length } = item.path;
    item.cut = 0.42 + chance(i * 7) * 0.16;
    item.parts = tapes.halves({
      cut: item.cut,
      ragged: 0.05 / length,
      tips: [0.05 / length, 0.05 / length],
      seed: i * 13 + 2,
      columns: 26,
      rows: 8,
      repeat: length / WIDE / 8,
    });
    item.ends.forEach((end, k) => end.inner.add(item.parts[k].mesh));
    item.from = next;
    item.until = next + 0.12 + length * 0.075;
    next = item.until + 0.07;
  });
  const taped = next;

  const point = new THREE.Vector3();
  const out = new THREE.Vector3();
  const side = new THREE.Vector3();

  function layStrip(item, i, t, moved) {
    const laid = clamp01((t - item.from) / (item.until - item.from));
    const isOn = laid > 0;
    item.parts.forEach(({ mesh }) => (mesh.visible = isOn));
    if (!isOn) return;
    const curl = Math.min(1.6, moved * 3.4);
    if (item.laid === laid && item.curl === curl) return;
    Object.assign(item, { laid, curl });
    const { path, cut } = item;
    item.parts.forEach((part, k) =>
      part.bend((u, v, into) => {
        const s = Math.min(u, laid);
        path.at(s, point, out, side);
        const along = s * path.length;
        // It never lies quite flat, least of all at its tips.
        const tip = Math.max(0, 1 - Math.min(s, 1 - s) / 0.09);
        let lift =
          0.013 +
          0.005 * Math.sin(along * 27 + v * 4 + i) * Math.sin(along * 11 + i * 2 - v * 2) +
          0.022 * tip * tip * (0.4 + v * 0.8);
        if (curl > 0) {
          const loose = k ? (1 - s) / (1 - cut) : s / cut;
          const half = path.length * (k ? 1 - cut : cut);
          lift += curl * loose * loose * half * 0.55;
          path.at(s + (k ? 1 : -1) * loose * loose * curl * 0.2, point, out, side);
        }
        into
          .copy(point)
          .addScaledVector(side, (v - 0.5) * WIDE)
          .addScaledVector(out, lift);
      }),
    );
  }

  /* ---- The roll that lays them ---- */
  const roll = tapes.roll({ radius: 0.26, width: WIDE * 1.02 });
  group.add(roll.group);
  const basis = new THREE.Matrix4();
  const ahead = new THREE.Vector3();

  /** Where the roll is when a strip is laid up to `u`. */
  function rollOn(item, u) {
    item.path.at(u, point, out, side);
    ahead.crossVectors(side, out);
    basis.makeBasis(ahead, side, out);
    return {
      place: point.clone().addScaledVector(out, roll.radius),
      turn: new THREE.Quaternion().setFromRotationMatrix(basis),
      out: out.clone(),
    };
  }
  // It flies in from the left, hops from strip to strip and leaves past the camera.
  const legs = [];
  const first = rollOn(strips[0], 0);
  legs.push({
    from: { ...first, place: new THREE.Vector3(-3.6, 3.3, 2.6) },
    to: first,
    start: MESS.tape - 0.3,
    end: strips[0].from,
  });
  strips.forEach((item, i) => {
    const after = strips[i + 1];
    const last = rollOn(item, 1);
    legs.push({
      from: last,
      to: after
        ? rollOn(after, 0)
        : { ...last, place: new THREE.Vector3(-3.4, 2.4, 5.5), out: last.out },
      start: item.until,
      end: after ? after.from : item.until + 0.32,
      high: after ? 0.22 : 0,
    });
  });
  function moveRoll(t) {
    const item = strips.find(({ from, until }) => t >= from && t < until);
    const leg = legs.find(({ start, end }) => t >= start && t < end);
    roll.group.visible = Boolean(item || leg);
    if (item) {
      const u = clamp01((t - item.from) / (item.until - item.from));
      const { place, turn } = rollOn(item, u);
      roll.group.position.copy(place);
      roll.group.quaternion.copy(turn);
      roll.spin.rotation.y = -(u * item.path.length) / roll.radius;
    } else if (leg) {
      const u = (t - leg.start) / (leg.end - leg.start);
      roll.group.position
        .lerpVectors(leg.from.place, leg.to.place, u)
        .addScaledVector(leg.from.out, Math.sin(u * Math.PI) * (leg.high || 0));
      roll.group.quaternion.slerpQuaternions(leg.from.turn, leg.to.turn, smooth(u));
      roll.spin.rotation.y -= 0.12;
    }
  }

  /* ---- The words, on tape over the whole picture ---- */
  const words = new THREE.Group();
  group.add(words);
  const scraps = new THREE.InstancedMesh(
    track(new THREE.PlaneGeometry(1, 0.7, 2, 1)),
    tapes.silver,
    30,
  );
  scraps.frustumCulled = false;
  words.add(scraps);
  let lines = [];
  let bigRoll = null;
  let layout = '';
  let disposeWords = () => {};
  // What writes each line, and what still has to be written, one after another.
  let writers = [];
  let toWrite = [];
  let now = 0;
  let pen = null;
  loadMarker().then((found) => {
    pen = found;
    // Written with another one so far? Then all of it is done again, unless it is finished
    // and can be seen by now.
    if (toWrite.length || now < MESS.words) toWrite = [...writers];
  });

  /** Cuts the strips for a window of this shape. Its half height is 1, and `aspect` its half width. */
  function layOut(aspect) {
    const shape = aspect > 1.15 ? 0 : 1;
    const texts = TAPED_WORDS[shape];
    const isPhone = aspect < 0.72;
    disposeWords();
    // All of this is thrown away again when the window changes its shape.
    const made = [];
    const kit = {
      ...arena,
      track: (item) => {
        made.push(item);
        return item;
      },
      standard: (options) => {
        const look = new THREE.MeshStandardMaterial(options);
        made.push(look);
        return look;
      },
      canvasTexture: (width, height) => {
        const surface = document.createElement('canvas');
        surface.width = width;
        surface.height = height;
        const texture = new THREE.CanvasTexture(surface);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        made.push(texture);
        return { ctx: surface.getContext('2d'), width, height, texture };
      },
    };
    const own = createTapes(kit);
    const room = Math.min(aspect * (isPhone ? 1.9 : 1.8), 3.35);
    const letter = Math.min(room / LONGEST[shape], 0.17);
    const tall = letter * (isPhone ? 2 : 1.72);
    const long = aspect * 2 + tall * 4;
    const wide = aspect > 1.15 ? 4096 : 2048;
    const high = Math.round((wide * tall) / long / 4) * 4;
    const pitch = tall * 1.04;
    // The button to skip the intro stands below them: in the middle on a phone, else aside.
    const middle = isPhone ? Math.max(-0.64, -0.86 + (texts.length * pitch) / 2) : -0.6;
    const each = MESS.wordsFor / texts.length;
    const most = { size: (letter * wide) / long, room: (room * wide) / long };
    writers = [];
    lines = texts.map((_, i) => {
      const picture = kit.canvasTexture(wide, high);
      writers.push(() => {
        const { ctx, texture } = picture;
        const withPen = pen || SPARE_PEN;
        // The marker's small letters are capitals too. On a phone's narrow strips all of them
        // are written that way, so that every letter is as tall as the next.
        const isEven = isPhone && withPen !== SPARE_PEN;
        const words = isEven ? texts.map((text) => text.toLowerCase()) : texts;
        paintTape(ctx, wide, high, i * 31 + 7);
        writeWithMarker(ctx, words[i], {
          x: wide / 2,
          y: high * 0.52,
          size: sizeForAll(ctx, words, { ...most, pen: withPen }),
          pen: withPen,
          seed: i * 17,
        });
        texture.needsUpdate = true;
      });
      const look = own.material(picture.texture, long / tall, {
        emissiveMap: picture.texture,
        emissive: 0xffffff,
        emissiveIntensity: 0.24,
      });
      const cut = 0.5 + [-0.035, 0.03, -0.02][i];
      const parts = own.halves({
        look,
        cut,
        ragged: 0.075 / long,
        rows: 14,
        columns: 60,
        seed: i * 19 + 3,
      });
      const holder = new THREE.Group();
      holder.position.set(0, middle + ((texts.length - 1) / 2 - i) * pitch, i * 0.02);
      holder.rotation.z = [-0.026, 0.02, -0.018][i];
      parts.forEach(({ mesh }) => {
        mesh.castShadow = mesh.receiveShadow = false;
        holder.add(mesh);
      });
      words.add(holder);
      const creases = Array.from({ length: 9 }, (_, k) => ({
        at: (k + chance(k * 3 + i)) / 9,
        lean: (chance(k * 5 + i) - 0.5) * 0.07,
        wide: 0.004 + chance(k * 7 + i) * 0.008,
        high: (0.25 + chance(k * 11 + i) * 0.75) * tall * 0.055,
      }));
      const from = MESS.words + i * each;
      return { holder, parts, creases, cut, long, tall, from, until: from + each * 0.92, i };
    });
    toWrite = [...writers];
    bigRoll = own.roll({ radius: tall * 1.2, width: tall * 1.02 });
    bigRoll.group.traverse((item) => {
      item.castShadow = false;
      item.receiveShadow = false;
    });
    words.add(bigRoll.group);
    words.traverse((item) => item.layers.set(APART));
    disposeWords = () => {
      lines.forEach(({ holder }) => words.remove(holder));
      words.remove(bigRoll.group);
      made.forEach((item) => item.dispose());
    };
  }

  function layWords(item, t, moved) {
    const { creases, cut, long, tall, parts, holder } = item;
    const laid = clamp01((t - item.from) / (item.until - item.from));
    holder.visible = laid > 0;
    if (!holder.visible) return;
    const isBack = item.i % 2 === 1;
    // Just before it gives way, the tear shows at the upper edge.
    const crack = moved > 0 ? 1 : ramp(t, MESS.strain, MESS.snap) ** 2 * 0.8;
    const gone = Math.max(0, moved - item.i * 0.016);
    if (item.laid === laid && item.crack === crack && item.gone === gone) return;
    Object.assign(item, { laid, crack, gone });
    parts.forEach((part, k) =>
      part.bend((u, v, into) => {
        const s = isBack ? Math.max(u, 1 - laid) : Math.min(u, laid);
        let lift = 0;
        for (const crease of creases) {
          const off = (s - crease.at - crease.lean * (v - 0.5)) / crease.wide;
          if (off > -3 && off < 3) lift += crease.high * Math.exp(-off * off);
        }
        // Measured from the end that still holds.
        const hold = (k ? 1 - cut : cut) * long;
        let reach = (k ? 1 - s : s) * long;
        const near = Math.max(0, 1 - (hold - reach) / 0.2);
        reach -= near * Math.max(0, v - 1 + crack) * 0.035;
        let drop = 0;
        if (gone > 0) {
          drop = gone * gone * 1.5 * (reach / hold);
          lift += Math.sin(reach * 7 - gone * 34) * 0.05 * Math.min(1, gone * 5);
          // The loose end rolls up, faster and faster.
          const start = hold - 0.05 - gone * 9;
          const past = reach - start;
          if (past > 0) {
            const round = 0.1 + v * 0.025;
            const turn = past / round;
            const radius = round * Math.max(0.35, 1 - turn * 0.02);
            reach = start + Math.sin(turn) * radius;
            lift += (1 - Math.cos(turn)) * radius;
          }
        }
        into.set(k ? long / 2 - reach : reach - long / 2, (v - 0.5) * tall - drop, lift);
      }),
    );
  }

  function moveBigRoll(t) {
    const item = lines.find(({ from, until }) => t >= from && t < until);
    bigRoll.group.visible = Boolean(item);
    if (!item) return;
    const u = clamp01((t - item.from) / (item.until - item.from));
    const way = item.i % 2 ? -1 : 1;
    const x = way * (u - 0.5) * item.long;
    const { holder } = item;
    bigRoll.group.rotation.z = holder.rotation.z;
    bigRoll.group.position
      .set(x, 0, bigRoll.radius)
      .applyAxisAngle(ahead.set(0, 0, 1), holder.rotation.z)
      .add(holder.position);
    bigRoll.spin.rotation.y = (-x / bigRoll.radius) * 1;
  }

  /** Bits of tape fly from where it tears. */
  const bit = new THREE.Object3D();
  function moveScraps(moved) {
    scraps.visible = moved > 0 && lines.length > 0;
    if (!scraps.visible) return;
    for (let i = 0; i < scraps.count; i += 1) {
      const { holder, cut, long, tall } = lines[i % lines.length];
      const speed = 0.6 + chance(i) * 2.6;
      const turn = chance(i * 3) * Math.PI * 2;
      bit.position.set(
        (cut - 0.5) * long + Math.cos(turn) * speed * moved,
        holder.position.y + Math.sin(turn) * speed * moved * 0.8 + 1.1 * moved - 2.6 * moved ** 2,
        0.1 + chance(i * 5) * 1.4 * moved,
      );
      bit.rotation.set(moved * 9 * chance(i * 7), moved * 11 * chance(i * 11), i);
      bit.scale.setScalar(tall * (0.05 + chance(i * 13) * 0.16));
      bit.updateMatrix();
      scraps.setMatrixAt(i, bit.matrix);
    }
    scraps.instanceMatrix.needsUpdate = true;
  }

  /* ---- Everything together ---- */

  /** How high a thing is, that comes down at `at` and bounces off again. */
  function heightAt(t, { at, hops }) {
    const falls = 0.3;
    if (t < at) return 3.2 * (1 - ((t - at + falls) / falls) ** 2);
    let left = t - at;
    for (const [high, lasts] of hops) {
      if (left < lasts) return high * 4 * (left / lasts) * (1 - left / lasts);
      left -= lasts;
    }
    return 0;
  }

  const LANDINGS = [MESS.board, MESS.laptop, MESS.buzzer];
  /** What is on the table hops a little when something else lands on it. */
  const hop = (since) =>
    since > 0 && since < 0.2 ? 0.045 * 4 * (since / 0.2) * (1 - since / 0.2) : 0;

  function moveBody(item, t, moved) {
    const { outer, pivot, lands, flies } = item;
    const place = [0, 0, 0];
    const turn = [0, 0, 0];
    if (lands) {
      const { at, tilt } = lands;
      outer.visible = t > at - 0.3;
      place[1] = heightAt(t, lands);
      const since = t - at;
      const left =
        since < 0 ? 0.35 - since * 2.2 : 0.35 * Math.exp(-since * 8) * Math.cos(since * 24);
      tilt.forEach((value, k) => (turn[k] = value * left));
      for (const other of LANDINGS) if (other > at) place[1] += hop(t - other);
    } else {
      for (const other of LANDINGS) {
        const since = t - other;
        if (since > 0) place[1] -= 0.03 * Math.exp(-since * 11) * Math.sin(since * 40);
      }
    }
    if (moved > 0) {
      flies.speed.forEach((value, k) => (place[k] += value * moved));
      place[1] -= (flies.falls ?? 4.6) * moved * moved;
      flies.spin.forEach((value, k) => (turn[k] += value * moved));
    }
    outer.position.set(pivot[0] + place[0], pivot[1] + place[1], pivot[2] + place[2]);
    outer.rotation.set(...turn);
  }

  /** How bright it is. The light takes two goes to come on, and goes out in the end. */
  function lightAt(t, since) {
    if (t < MESS.light) return 0;
    const lit = t - MESS.light;
    if (lit > 0.08 && lit < 0.2) return 0.05;
    const flash = lit > 0.2 ? Math.exp(-(lit - 0.2) * 7) * 0.5 : 0;
    return (1 + flash) * (1 - ramp(since, MESS.fade, MESS.dark - 0.1));
  }

  const look = new THREE.Vector3();
  const eye = new THREE.Vector3();
  // It comes from above, out of the picture.
  const light = {
    level: 0,
    place: new THREE.Vector3(-0.9, 5, 4.2),
    aim: new THREE.Vector3(0.1, 1.1, -0.6),
  };

  group.traverse((item) => item.layers.set(APART));
  group.visible = false;

  return {
    group,
    /** The only light in here: how bright it is, where it comes from and what it points at. */
    light,
    /** When the last strip on the table is stuck down. */
    taped,
    /** When each strip and each line of words begins, for those who play the sounds. */
    times: () => [...strips.map(({ from }) => from), ...lines.map(({ from }) => from)],
    /**
     * Shows the mess `t` seconds after it began, and `since` seconds after the tape gave
     * way (below 0: it still holds). `lean` moves the camera with the visitor's pointer.
     */
    update(t, since, lean = { x: 0, y: 0 }) {
      now = t;
      const aspect = size.width / size.height;
      if (layout !== aspect.toFixed(2)) {
        layout = aspect.toFixed(2);
        layOut(aspect);
      }
      // One line at a time, so that nothing stutters.
      if (toWrite.length && t > (pen ? 0.3 : 2)) toWrite.shift()();
      const moved = flow(since);
      // The tape creaks before it gives way.
      const strain = since > 0 ? 0 : ramp(t, MESS.strain, MESS.snap) ** 1.5;
      const shiver = strain * 0.014;
      group.position.set(Math.sin(t * 83) * shiver, Math.sin(t * 71 + 1) * shiver * 0.7, 0);

      for (const item of bodies) moveBody(item, t, moved);
      for (const pen of pens) pen.outer.visible = t > MESS.board - 0.3;
      const opened = t - MESS.laptop;
      const open =
        smooth(clamp01(opened / 0.26)) * (1 + 0.1 * Math.exp(-opened * 7) * Math.sin(opened * 20));
      lid.rotation.x = Math.PI / 2 + (-0.23 - Math.PI / 2) * (opened > 0 ? open : 0);
      if (moved > 0) lid.rotation.x += Math.sin(moved * 8) * 0.7 * Math.min(1, moved * 3);

      strips.forEach((item, i) => layStrip(item, i, t, moved));
      moveRoll(t);
      lines.forEach((item) => layWords(item, t, moved));
      moveBigRoll(t);
      moveScraps(moved);

      light.level = lightAt(t, since);
      // The laptop's screen gives up on the way.
      screen.color.setScalar(since > 0.5 ? 0.2 : 0.86);

      dust.clock.value = t;
      dust.broke.value = since;
      dust.tall.value = arena.renderer.domElement.height;

      /* The camera walks up to it, and is thrown back when it all bursts. */
      const near = smooth(ramp(t, 0, MESS.strain + 0.4));
      const back = since > 0 ? 1 - Math.exp(-moved * 4) : 0;
      const tan = Math.tan((camera.fov * Math.PI) / 360);
      const isTall = aspect < 1.15;
      const tall = 4.1 - near * 0.35 - strain * 0.12 + back * 0.7;
      const wide = 3.5 + back * 0.5;
      const far = Math.max(tall / (2 * tan), wide / (2 * tan * aspect));
      look.set(0.08, 1.16 + back * 0.2, -0.3);
      const orbit = -0.16 + near * 0.2 + lean.x * 0.07;
      eye.set(Math.sin(orbit), 0.13 - lean.y * 0.03 - back * 0.05, Math.cos(orbit)).normalize();
      camera.position.copy(look).addScaledVector(eye, far);
      camera.lookAt(look);
      const { width: w, height: h } = size;
      camera.setViewOffset(w, h, 0, (isTall ? 0.05 : 0.01) * h, w, h);
      camera.updateMatrixWorld();

      // The words stick to the glass, so to speak: flat in front of the camera.
      words.visible = t >= MESS.words;
      if (words.visible) {
        words.position.set(0, 0, 0.5).unproject(camera).sub(camera.position).normalize();
        camera.getWorldDirection(ahead);
        words.position.multiplyScalar(NEAR / words.position.dot(ahead)).add(camera.position);
        words.position.sub(group.position);
        words.quaternion.copy(camera.quaternion);
        words.scale.setScalar(NEAR * tan);
      }
    },
    dispose: () => disposeWords(),
  };
}
