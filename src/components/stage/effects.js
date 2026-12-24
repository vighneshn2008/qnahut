import * as THREE from 'three';
import { APART, NOT_MIRRORED } from './floor.js';

/**
 * The big moments: confetti, fountains of sparks and lightning. The graphics
 * chip works out where every piece is, so hundreds cost next to nothing.
 */

/* ---- Confetti ---- */

// How quickly the air stops a piece, and how it then sinks.
const DRAG = 1.55;
const SINK = 1.75;

/** The moment a piece thrown up from `y` at `speed` comes down to `ground`. */
function landsAt(y, speed, ground) {
  const height = (t) => y - SINK * t + ((speed + SINK) * (1 - Math.exp(-DRAG * t))) / DRAG;
  let low = 0.4;
  let high = 14;
  for (let i = 0; i < 18; i += 1) {
    const middle = (low + high) / 2;
    if (height(middle) > ground) low = middle;
    else high = middle;
  }
  return high;
}

const RAINBOW = ['#ff4d5e', '#ffb52e', '#ffe34d', '#3ddc84', '#35b6ff', '#a06bff', '#ff6fc8'];
const GOLD = ['#ffd45c', '#e2a11f', '#fff3c9', '#f5bd3a'];

export function createConfetti({ scene, track, palette, compact, groundAt, isOn }) {
  const count = compact ? 240 : 900;
  const shape = track(new THREE.InstancedBufferGeometry());
  const piece = new THREE.PlaneGeometry(0.115, 0.18).rotateX(-Math.PI / 2);
  shape.index = piece.index;
  shape.attributes.position = piece.attributes.position;
  const attribute = (name) => {
    const values = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    shape.setAttribute(name, values);
    return values;
  };
  const from = attribute('from'); // where it starts, and when
  const speed = attribute('speed'); // how it is thrown, and when it lands
  const spin = attribute('spin'); // how it rocks and turns, and its size
  const tint = attribute('tint'); // its colour, and how much it shines
  for (let i = 0; i < count; i += 1) from.setW(i, 1e6);
  shape.instanceCount = count;
  const uniforms = { clock: { value: 0 }, life: { value: 1e6 } };
  const material = track(
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float clock, life;
        attribute vec4 from, speed, spin, tint;
        varying vec3 vColor;
        varying vec3 vNormal;
        varying vec3 vSpot;
        varying float vShine;
        mat3 turnX(float a) { float s = sin(a), c = cos(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
        mat3 turnY(float a) { float s = sin(a), c = cos(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
        mat3 turnZ(float a) { float s = sin(a), c = cos(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
        void main() {
          float age = clock - from.w;
          float t = clamp(age, 0.0, speed.w);
          vec3 sink = vec3(0.0, -${SINK.toFixed(2)}, 0.0);
          vec3 at = from.xyz + sink * t
            + (speed.xyz - sink) * (1.0 - exp(-${DRAG.toFixed(2)} * t)) / ${DRAG.toFixed(2)};
          // It rocks from side to side as it sinks, and lies flat once it is down.
          float air = 1.0 - smoothstep(speed.w - 0.35, speed.w, t);
          at.x += sin(t * spin.x * 0.6 + spin.z) * 0.16 * min(t, 1.0);
          at.z += cos(t * spin.y * 0.6 + spin.z) * 0.16 * min(t, 1.0);
          mat3 turn = turnY(spin.z * 6.0 + t * spin.y * 0.4)
            * turnX(sin(t * spin.x + spin.z * 9.0) * 1.6 * air)
            * turnZ(cos(t * spin.y + spin.z * 5.0) * 1.3 * air);
          float gone = smoothstep(life, life + 1.2, age);
          vec3 local = turn * position * spin.w * step(0.0, age) * (1.0 - gone);
          vSpot = at + local;
          vNormal = turn * vec3(0.0, 1.0, 0.0);
          vColor = tint.rgb;
          vShine = tint.w * air;
          gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vColor;
        varying vec3 vNormal;
        varying vec3 vSpot;
        varying float vShine;
        void main() {
          vec3 view = normalize(cameraPosition - vSpot);
          vec3 n = normalize(vNormal);
          if (dot(n, view) < 0.0) n = -n;
          float lit = 0.62 + 0.55 * abs(dot(n, normalize(vec3(0.25, 0.8, 0.5))));
          float glint = pow(max(dot(n, normalize(view + vec3(0.2, 0.9, 0.4))), 0.0), 40.0);
          gl_FragColor = vec4(vColor * (lit + glint * vShine * 2.6), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  const cloud = new THREE.Mesh(shape, material);
  cloud.frustumCulled = false;
  cloud.visible = false;
  scene.add(cloud);

  let next = 0;
  let mix = 'theme';
  const color = new THREE.Color();
  const rainbow = RAINBOW.map((value) => new THREE.Color(value));
  const gold = GOLD.map((value) => new THREE.Color(value));

  return {
    clock: uniforms.clock,
    /** 'theme' for its colours, 'rainbow' or 'gold'. */
    setMix(name) {
      mix = name;
    },
    /** Pieces stay on the floor for good, unless `keep` says for how long. */
    keep(seconds) {
      uniforms.life.value = seconds;
    },
    /** Fires a part of the confetti up from `x`, `y`, `z`, leaning towards `lean`. */
    burst(x, y, z, { power = 1, part = 0.5, lean = 0, wide = 1 } = {}) {
      if (!isOn('confetti')) return;
      let choices = [palette.primary, palette.text, palette.primary, palette.secondary];
      if (mix === 'rainbow') choices = rainbow;
      if (mix === 'gold') choices = gold;
      const pieces = Math.round(count * part);
      const now = uniforms.clock.value;
      for (let k = 0; k < pieces; k += 1) {
        const i = next;
        next = (next + 1) % count;
        const angle = Math.random() * Math.PI * 2;
        const out = Math.sqrt(Math.random()) * 4.4 * power * wide;
        const up = (5 + Math.random() * 7.5) * power;
        const side = Math.cos(angle) * out + lean * up;
        const deep = Math.sin(angle) * out * 0.8;
        // Where it will lie decides how high the floor is there.
        const ground = groundAt(x + side / DRAG, z + deep / DRAG) + 0.008 + (i % 9) * 0.0015;
        from.setXYZW(i, x, y, z, now + Math.random() * 0.12);
        speed.setXYZW(i, side, up, deep, landsAt(y, up, ground));
        spin.setXYZW(
          i,
          3 + Math.random() * 5,
          3 + Math.random() * 5,
          Math.random(),
          0.65 + Math.random() * 0.75,
        );
        color.copy(choices[i % choices.length]);
        tint.setXYZW(i, color.r, color.g, color.b, i % 3 ? 0.35 : 1);
      }
      for (const values of [from, speed, spin, tint]) values.needsUpdate = true;
      cloud.visible = true;
    },
    clear() {
      for (let i = 0; i < count; i += 1) from.setW(i, 1e6);
      from.needsUpdate = true;
      cloud.visible = false;
    },
  };
}

/* ---- Sparks ---- */

const FOUNTAINS = 8;

export function createSparks({ scene, track, palette, compact, isOn }) {
  const count = compact ? 400 : 1920;
  const shape = track(new THREE.InstancedBufferGeometry());
  const streak = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0);
  shape.index = streak.index;
  shape.attributes.position = streak.attributes.position;
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i += 1) seeds[i] = Math.random();
  shape.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  shape.instanceCount = count;
  const uniforms = {
    clock: { value: 0 },
    hot: { value: new THREE.Color(1, 0.84, 0.5) },
    color: { value: palette.primary },
    // Per fountain: its place and how wide it sprays; then its speed, start and end.
    places: { value: Array.from({ length: FOUNTAINS }, () => new THREE.Vector4()) },
    times: { value: Array.from({ length: FOUNTAINS }, () => new THREE.Vector4(0, -9, -9, 1)) },
  };
  const material = track(
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float clock;
        uniform vec4 places[${FOUNTAINS}];
        uniform vec4 times[${FOUNTAINS}];
        attribute vec4 seed;
        varying float vAge;
        varying vec2 vAt;
        void main() {
          int one = gl_InstanceID % ${FOUNTAINS};
          vec4 place = places[one];
          vec4 time = times[one];
          float life = time.w * (0.6 + 0.4 * seed.z);
          float age = mod(clock + seed.x * life, life);
          float born = clock - age;
          vAge = age / life;
          vAt = position.xy;
          float angle = seed.y * 6.2831853;
          float out01 = sqrt(seed.w) * place.w;
          vec3 v = vec3(cos(angle) * out01, 1.0, sin(angle) * out01) * time.x * (0.55 + 0.45 * seed.z);
          vec3 pull = vec3(0.0, -8.5, 0.0);
          vec3 at = place.xyz + v * age + 0.5 * pull * age * age;
          vec3 going = v + pull * age;
          vec3 back = at - going * 0.042;
          vec3 view = cameraPosition - at;
          // As thin as a wire, but never thinner than the screen can show.
          float thick = max(0.011, length(view) * 0.0017) * (1.0 - vAge * 0.5);
          vec3 side = normalize(cross(going, view)) * thick;
          vec3 spot = mix(back, at, position.y) + side * position.x;
          bool on = born > time.y && born < time.z;
          gl_Position = on ? projectionMatrix * viewMatrix * vec4(spot, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 hot, color;
        varying float vAge;
        varying vec2 vAt;
        void main() {
          float core = (1.0 - abs(vAt.x)) * vAt.y * vAt.y;
          vec3 glow = mix(hot * 6.5, color * 4.2, smoothstep(0.0, 0.55, vAge));
          gl_FragColor = vec4(glow * core * (1.0 - vAge * vAge), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  const cloud = new THREE.Mesh(shape, material);
  cloud.frustumCulled = false;
  cloud.visible = false;
  cloud.renderOrder = 5;
  cloud.layers.enable(APART);
  scene.add(cloud);
  let next = 0;
  let until = -9;

  return {
    clock: uniforms.clock,
    /** Lights a fountain for some `seconds`. A very short one is a single spray. */
    light(x, y, z, { seconds = 2, speed = 7.5, wide = 0.16, life = 1.1 } = {}) {
      if (!isOn('sparks')) return;
      const now = uniforms.clock.value;
      uniforms.places.value[next].set(x, y, z, wide);
      uniforms.times.value[next].set(speed, now, now + seconds, life);
      next = (next + 1) % FOUNTAINS;
      until = Math.max(until, now + seconds + life);
      cloud.visible = true;
    },
    clear() {
      uniforms.times.value.forEach((time) => time.set(0, -9, -9, 1));
      until = -9;
    },
    rest() {
      if (cloud.visible && uniforms.clock.value > until) cloud.visible = false;
    },
  };
}

/* ---- Lightning ---- */

const FORKS = [26, 11, 11, 9];
const BOLT_SECONDS = 0.75;

/** A jagged line: every joint strays from the straight way, the ends don't. */
function jag(from, to, steps, stray) {
  const points = [];
  let x = 0;
  let z = 0;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const hold = Math.sin(Math.PI * Math.min(1, t * 1.04));
    x = x * 0.55 + (Math.random() - 0.5) * stray;
    z = z * 0.55 + (Math.random() - 0.5) * stray * 0.5;
    points.push(new THREE.Vector3().lerpVectors(from, to, t).add({ x: x * hold, y: 0, z }));
  }
  return points;
}

/** One bolt with its forks. */
function createBolt({ scene, track }) {
  const joints = FORKS.reduce((sum, steps) => sum + steps + 1, 0);
  const shape = track(new THREE.BufferGeometry());
  const attribute = (name, size) => {
    const values = new THREE.BufferAttribute(new Float32Array(joints * 2 * size), size);
    values.setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute(name, values);
    return values;
  };
  const position = attribute('position', 3);
  const ahead = attribute('ahead', 3);
  const edge = attribute('edge', 3); // which side of the line, how far down, how thick
  const index = [];
  let first = 0;
  for (const steps of FORKS) {
    for (let i = 0; i < steps; i += 1) {
      const a = first + i * 2;
      index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    first += (steps + 1) * 2;
  }
  shape.setIndex(index);
  const uniforms = {
    color: { value: new THREE.Color() },
    level: { value: 0 },
    reach: { value: 0 },
  };
  const material = track(
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 ahead;
        attribute vec3 edge;
        varying vec3 vEdge;
        void main() {
          vEdge = edge;
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          vec4 next = modelViewMatrix * vec4(ahead, 1.0);
          vec2 along = normalize(next.xy - view.xy + vec2(0.0001));
          view.xy += vec2(-along.y, along.x) * edge.x * edge.z * 0.42;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        uniform vec3 color;
        uniform float level, reach;
        varying vec3 vEdge;
        void main() {
          float off = abs(vEdge.x);
          float core = smoothstep(0.17, 0.05, off);
          float halo = exp(-off * 5.0) * (1.0 - off);
          float there = smoothstep(reach + 0.02, reach - 0.02, vEdge.y);
          vec3 glow = vec3(5.0) * core + color * halo * 3.0;
          gl_FragColor = vec4(glow * level * there * min(1.0, vEdge.z * 1.4), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  const mesh = new THREE.Mesh(shape, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 7;
  scene.add(mesh);
  const start = new THREE.Vector3();
  const end = new THREE.Vector3();
  let age = 99;
  let again = 0;
  let power = 1;

  function shapeBolt() {
    let at = 0;
    const lay = (points, thick, downFrom, downTo) => {
      points.forEach((point, i) => {
        const down = downFrom + ((downTo - downFrom) * i) / (points.length - 1);
        const taper = thick * (1 - (i / (points.length - 1)) * (thick < 1 ? 0.85 : 0.25));
        const next =
          points[i + 1] ||
          point
            .clone()
            .multiplyScalar(2)
            .sub(points[i - 1]);
        for (const side of [-1, 1]) {
          position.setXYZ(at, point.x, point.y, point.z);
          ahead.setXYZ(at, next.x, next.y, next.z);
          edge.setXYZ(at, side, down, taper);
          at += 1;
        }
      });
    };
    const trunk = jag(start, end, FORKS[0], 0.95);
    lay(trunk, 1, 0, 1);
    FORKS.slice(1).forEach((steps, k) => {
      const from = Math.round(FORKS[0] * (0.2 + k * 0.2 + Math.random() * 0.1));
      const root = trunk[from];
      const way = k % 2 ? 1 : -1;
      const tip = root
        .clone()
        .add({ x: way * (1.3 + Math.random() * 1.6), y: -1.4 - Math.random() * 1.6, z: 0 });
      const down = from / FORKS[0];
      lay(jag(root, tip, steps, 0.55), 0.5, down, Math.min(1, down + 0.35));
    });
    for (const values of [position, ahead, edge]) values.needsUpdate = true;
  }

  return {
    end,
    color: uniforms.color.value,
    /** How much of it is left, from 1 as it strikes to 0. */
    left: () => (age > BOLT_SECONDS ? 0 : 1 - Math.max(0, age) / BOLT_SECONDS),
    level: () => (age < 0 || age > BOLT_SECONDS ? 0 : power * (1 - age / BOLT_SECONDS) ** 2),
    start(from, to, color, wait, strength) {
      start.copy(from);
      end.copy(to);
      uniforms.color.value.copy(color);
      power = strength;
      age = -wait;
      again = 0.1;
      shapeBolt();
    },
    update(delta) {
      age += delta;
      mesh.visible = age >= 0 && age < BOLT_SECONDS;
      if (!mesh.visible) return;
      again -= delta;
      // It finds a new way down as it dies, but only ever gets darker: no strobe.
      if (again < 0 && age < 0.45) {
        again = 0.09;
        shapeBolt();
      }
      uniforms.reach.value = Math.min(1.1, age / 0.045);
      uniforms.level.value = power * (1 - age / BOLT_SECONDS) ** 2.4 * 1.15;
    },
    clear() {
      age = 99;
      mesh.visible = false;
    },
  };
}

export function createLightning({ scene, track, palette, compact, isOn }) {
  const bolts = Array.from({ length: compact ? 2 : 4 }, () => createBolt({ scene, track }));
  const light = new THREE.PointLight(0xffffff, 0, 16, 1.6);
  light.layers.enable(NOT_MIRRORED);
  scene.add(light);
  const spot = new THREE.Vector3();
  let next = 0;
  // The one that lights up the set.
  let main = bolts[0];

  return {
    light,
    /** 1 as one strikes, then 0 again. The set can flash along. */
    level: () => Math.max(...bolts.map((bolt) => bolt.level())),
    /** One that waits, or has less `power`, only comes down beside the main one. */
    strike(from, to, color = palette.primary, { wait = 0, power = 1 } = {}) {
      if (!isOn('lightning')) return;
      const bolt = bolts[next];
      next = (next + 1) % bolts.length;
      bolt.start(from, to, color, wait, power);
      if (!wait) main = bolt;
    },
    /** Glows on by itself at `x`, `y`, `z`, for a buzzer or a winner. */
    update(delta, glow = null) {
      for (const bolt of bolts) bolt.update(delta);
      if (main.left() > 0) {
        light.position.set(main.end.x, main.end.y + 2.4, main.end.z + 1.2);
        light.color.copy(main.color);
        light.intensity = main.left() ** 3 * 70;
        return;
      }
      const ease = 1 - Math.exp(-delta * 7);
      light.intensity += ((glow?.power ?? 0) - light.intensity) * ease;
      if (glow) {
        light.position.lerp(spot.set(glow.x, glow.y, glow.z), light.intensity < 1 ? 1 : ease);
        light.color.lerp(glow.color, light.intensity < 1 ? 1 : ease);
      }
    },
    clear() {
      for (const bolt of bolts) bolt.clear();
    },
  };
}
