import * as THREE from 'three';
import { clamp01, surface } from './shapes.js';
import { fitText, FONT } from './type.js';

/**
 * One giant buzzer: a glossy cap in a golden collar, on a dark base with a ring of
 * light that burns down with the clock. It stands in front of a team on its phone, and
 * in front of whoever plays along on the website.
 *
 * It is modelled two units wide, and stands on its group's origin.
 */

// How far the cap goes down.
const TRAVEL = 0.2;
// Where the cap sits when nobody presses it.
const CAP_AT = 0.62;
// The label faces somebody who looks down on it from the front at this angle.
const LABEL_TILT = 0.74;

const QUARTER = Math.PI / 2;
/** How far out the edge is at each angle, for a circle or a square with round corners. */
const round = () => 1;
const square = (angle) =>
  0.97 / (Math.abs(Math.cos(angle)) ** 4.6 + Math.abs(Math.sin(angle)) ** 4.6) ** (1 / 4.6);

/** Each cap by its height, and how sharply it turns from the side to the top. */
const SHAPES = {
  dome: { edge: round, height: 0.66, turn: 0.92 },
  arcade: { edge: square, height: 0.36, turn: 0.42 },
  ring: { edge: round, height: 0.12, turn: 0.2 },
};

/** Spins a `profile` of [out, up] around, along an `edge`. */
const spin = (profile, edge, around = 72) =>
  surface(around, profile.length - 1, (u, v) => {
    const [out, up] = profile[Math.round(v * (profile.length - 1))];
    const angle = u * Math.PI * 2;
    const far = out * edge(angle);
    return [Math.sin(angle) * far, up, Math.cos(angle) * far];
  });

function capProfile({ height, turn }) {
  const points = [[1, -0.34]];
  for (let i = 0; i <= 26; i += 1) {
    const at = (i / 26) * QUARTER;
    points.push([
      i === 26 ? 0.0001 : Math.cos(at) ** turn,
      height * Math.sin(at) ** Math.max(turn, 0.6),
    ]);
  }
  return points;
}

const COLLAR = [
  [1.42, 0.44],
  [1.425, 0.5],
  [1.4, 0.57],
  [1.33, 0.63],
  [1.24, 0.66],
  [1.15, 0.64],
  [1.09, 0.59],
  [1.06, 0.5],
  [1.05, 0.3],
];
const BASE = [
  [1.78, -0.9],
  [1.8, 0.0],
  [1.79, 0.1],
  [1.75, 0.2],
  [1.68, 0.29],
  [1.6, 0.34],
  [1.36, 0.42],
  [1.3, 0.44],
];
// Where the ring of light lies on the base.
const RING = { out: 1.56, up: 0.375, thick: 0.05 };

export function createBuzzer(arena) {
  const { track, mats, palette, canvasTexture } = arena;
  const group = new THREE.Group();
  const add = (geometry, material, parent = group) => {
    const item = new THREE.Mesh(track(geometry), material);
    item.castShadow = true;
    item.receiveShadow = true;
    parent.add(item);
    return item;
  };

  const base = add(new THREE.BufferGeometry(), mats.stage);
  const collar = add(new THREE.BufferGeometry(), mats.trim);

  /* ---- The ring of light, which is also the clock ---- */
  const clock = { color: { value: new THREE.Color() }, left: { value: 1 } };
  const ring = add(
    new THREE.BufferGeometry(),
    track(
      new THREE.ShaderMaterial({
        uniforms: clock,
        vertexShader: `
          varying vec2 vAt;
          void main() {
            vAt = position.xz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 color;
          uniform float left;
          varying vec2 vAt;
          void main() {
            // From the far side round, the way the hands of a clock go.
            float turn = fract(atan(vAt.x, -vAt.y) / 6.2831853 + 1.0);
            float gone = 1.0 - left;
            float lit = left > 0.999 ? 1.0 : smoothstep(-0.004, 0.004, turn - gone);
            float head = left > 0.999 || left < 0.001 ? 0.0 : exp(-abs(turn - gone) * 70.0);
            gl_FragColor = vec4(color * (0.07 + 0.93 * lit + 1.6 * head), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    ),
  );
  ring.castShadow = false;

  /* ---- The cap ---- */
  const cap = new THREE.Group();
  group.add(cap);
  const inner = { value: 0 };
  const plastic = track(
    new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0, envMapIntensity: 1.7 }),
  );
  plastic.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { inner });
    shader.vertexShader = shader.vertexShader.replace(
      'void main() {',
      'varying float vUp;\nvoid main() {\nvUp = position.y;',
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying float vUp;\nuniform float inner;\nvoid main() {')
      .replace(
        '#include <emissivemap_fragment>',
        `
        // Lit by a lamp inside: strongest low down, and where one looks deep into it.
        float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        float low = 1.0 - smoothstep(-0.1, 0.6, vUp);
        totalEmissiveRadiance *= 0.42 + low * 1.1 + facing * facing * (0.2 + inner);`,
      );
  };
  const button = add(new THREE.BufferGeometry(), plastic, cap);
  // Only the ring-shaped buzzer has one: a circle of light on a dark plate.
  const halo = add(
    new THREE.TorusGeometry(0.86, 0.055, 14, 120).rotateX(QUARTER).translate(0, 0.12, 0),
    track(new THREE.MeshBasicMaterial()),
    cap,
  );
  halo.castShadow = false;

  const words = canvasTexture(1024, 512);
  const label = add(
    new THREE.BufferGeometry(),
    track(
      new THREE.MeshBasicMaterial({
        map: words.texture,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    ),
    cap,
  );
  label.castShadow = false;
  label.receiveShadow = false;
  label.renderOrder = 1;

  /** The part of the cap that carries the label, with the words laid on it from the front. */
  function labelShape({ edge, height, turn }) {
    const [sin, cos] = [Math.sin(LABEL_TILT), Math.cos(LABEL_TILT)];
    const isFlat = height < 0.5;
    const middle = isFlat ? [height * 0.96, 0.02] : [height * 0.8, 0.52];
    const profile = capProfile({ height: height * 1.004, turn }).slice(1);
    const shape = spin(
      profile.map(([out, up]) => [out * 1.004, up]),
      edge,
    );
    const { position, uv } = shape.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const up = (position.getY(i) - middle[0]) * cos - (position.getZ(i) - middle[1]) * sin;
      uv.setXY(i, x / 1.92 + 0.5, up / 0.96 + 0.5);
    }
    return shape;
  }

  let shape = '';
  function setShape(name) {
    const next = SHAPES[name] ? name : 'dome';
    if (next === shape) return;
    shape = next;
    const form = SHAPES[shape];
    const shapes = [
      [base, spin(BASE, form.edge)],
      [collar, spin(COLLAR, form.edge)],
      [button, spin(capProfile(form), form.edge)],
      [label, labelShape(form)],
      [ring, ringShape(form.edge)],
    ];
    for (const [item, geometry] of shapes) {
      item.geometry.dispose();
      item.geometry = track(geometry);
    }
    halo.visible = shape === 'ring';
    drawn = '';
  }

  function ringShape(edge) {
    const { out, up, thick } = RING;
    return surface(144, 10, (u, v) => {
      const [angle, turn] = [u * Math.PI * 2, v * Math.PI * 2];
      const far = (out + Math.cos(turn) * thick) * edge(angle);
      return [Math.sin(angle) * far, up + Math.sin(turn) * thick, Math.cos(angle) * far];
    });
  }

  /* ---- What it says and how it looks ---- */
  let drawn = '';
  function write(text, ink, font) {
    const key = [text, ink, font, shape].join('|');
    if (key === drawn) return;
    drawn = key;
    const { ctx, width, height, texture } = words;
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    const { text: shown } = fitText(ctx, text, {
      weight: 850,
      most: shape === 'dome' ? 210 : 190,
      least: 60,
      room: shape === 'arcade' ? 780 : 700,
      font,
    });
    ctx.fillText(shown, width / 2, height / 2);
    texture.needsUpdate = true;
  }

  const look = { color: new THREE.Color(), level: 0.4, wanted: 0.4 };
  const move = { down: 0, speed: 0, wanted: 0 };
  const luma = (color) => 0.21 * color.r + 0.72 * color.g + 0.07 * color.b;

  /**
   * What the buzzer shows: its `color`, how strongly it is `lit` from inside (0 to 1), the
   * words on it, how much time is `left` (0 to 1) and the colour of that ring of light.
   */
  function set({ color, lit = 0.4, text = 'BUZZ', left = 1, ring: line, font = FONT }) {
    look.color.copy(color);
    look.wanted = lit;
    const isRing = shape === 'ring';
    // Deep, so that the light on it doesn't turn it pale.
    plastic.color.copy(color).multiplyScalar(0.36);
    if (isRing) plastic.color.copy(palette.void).lerp(color, 0.06);
    const isPale = !isRing && luma(color) > 0.3;
    write(text, isPale ? `#${palette.void.getHexString()}` : '#ffffff', font);
    clock.left.value = left;
    clock.color.value.copy(line || palette.primary).multiplyScalar(1.9);
  }

  setShape('dome');

  return {
    group,
    cap,
    setShape,
    set,
    /** Pushes the cap down, from 0 to 1. It springs back when it is let go. */
    press(amount) {
      move.wanted = amount;
    },
    /** Hits it, so that it goes down by itself and comes up again. */
    hit() {
      move.down = Math.max(move.down, 0.4);
      move.speed = 26;
    },
    update(delta) {
      const steps = Math.max(1, Math.ceil(delta / 0.008));
      for (let i = 0; i < steps; i += 1) {
        const step = delta / steps;
        move.speed += ((move.wanted - move.down) * 520 - move.speed * 24) * step;
        move.down += move.speed * step;
        // It lands on its base, rather than going through it.
        if (move.down > 1.1) Object.assign(move, { down: 1.1, speed: move.speed * -0.2 });
      }
      look.level += (look.wanted - look.level) * (1 - Math.exp(-delta * 14));
      cap.position.y = CAP_AT - move.down * TRAVEL;
      const isRing = shape === 'ring';
      const level = look.level + clamp01(move.down) * 0.25;
      plastic.emissive.copy(look.color);
      plastic.emissiveIntensity = isRing ? 0.02 + level * 0.08 : 0.1 + level * 0.62;
      inner.value = level * 0.8;
      halo.material.color.copy(look.color).multiplyScalar(0.8 + level * 2.2);
      label.material.color.setScalar(0.92 + level * 0.4);
    },
    /** The top of the cap in the world, where lightning strikes. */
    topOf(into = new THREE.Vector3()) {
      return cap.localToWorld(into.set(0, SHAPES[shape].height, 0));
    },
  };
}
