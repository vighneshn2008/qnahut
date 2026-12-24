import * as THREE from 'three';
import { APART } from './floor.js';

/**
 * The loud part of the show: flames, fireworks and bursts of light. Each has a few
 * places of its own that are used in turn, and the graphics chip does all the work.
 */

const NOISE = `
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float cloud(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(chance(cell), chance(cell + vec2(1.0, 0.0)), f.x),
      mix(chance(cell + vec2(0.0, 1.0)), chance(cell + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }`;

const FINISH = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

/* ---- Flames ---- */

const FLAMES = 4;

/** Jets of fire that shoot up from the stage, in the theme's own two bright colours. */
export function createFlames({ scene, track, palette }) {
  const shape = track(new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0));
  const jets = Array.from({ length: FLAMES }, (_, i) => {
    const uniforms = {
      place: { value: new THREE.Vector3() },
      tall: { value: 4 },
      age: { value: 9 },
      life: { value: 1 },
      seed: { value: i * 7.3 },
      inner: { value: palette.primary },
      outer: { value: palette.secondary },
    };
    const material = track(
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        // It hides a part of what is behind it, so that fire stays golden on any colour.
        premultipliedAlpha: true,
        depthWrite: false,
        vertexShader: `
          uniform vec3 place;
          uniform float tall;
          varying vec2 vAt;
          void main() {
            vAt = position.xy;
            // It stands upright and turns to face whoever looks.
            vec3 to = cameraPosition - place;
            vec3 side = normalize(vec3(to.z, 0.0, -to.x));
            vec3 at = place + side * position.x * tall * 0.3 + vec3(0.0, position.y * tall, 0.0);
            gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 inner, outer;
          uniform float age, life, seed;
          varying vec2 vAt;
          ${NOISE}
          void main() {
            float y = vAt.y;
            float up = y * 3.4 - age * 6.5;
            float lick = cloud(vec2(vAt.x * 3.0 + seed, up)) * 0.55
              + cloud(vec2(vAt.x * 7.0 - seed, up * 2.2)) * 0.45;
            // The jet leaves the nozzle, stands, and goes out from below.
            float front = smoothstep(0.0, 0.16, age);
            float tail = smoothstep(life - 0.42, life, age);
            float reach = front * (0.72 + 0.28 * lick) * (1.0 - 0.25 * tail);
            float wide = 0.1 + 0.42 * pow(y, 0.7);
            float x = abs(vAt.x + (lick - 0.5) * 0.75 * y) / wide;
            float body = (1.0 - smoothstep(0.25, 1.0, x)) * (1.0 - smoothstep(reach * 0.6, reach, y));
            body *= smoothstep(tail * 1.1 - 0.1, tail * 1.1 + 0.12, y + 0.1 * lick);
            // Hot and pale at the bottom of the jet, darker in the tongues at its top.
            float heat = body * (0.25 + 1.15 * lick) * (1.12 - 0.5 * y);
            vec3 color = outer * smoothstep(0.03, 0.4, heat) * 0.85;
            color = mix(color, inner * 1.15, smoothstep(0.28, 0.62, heat));
            color = mix(color, mix(inner, vec3(1.0), 0.72) * 1.9, smoothstep(0.62, 0.95, heat));
            float solid = smoothstep(0.03, 0.42, heat);
            gl_FragColor = vec4(color * solid, solid * 0.86);
            ${FINISH}
          }`,
      }),
    );
    const jet = new THREE.Mesh(shape, material);
    jet.frustumCulled = false;
    jet.visible = false;
    jet.renderOrder = 4;
    scene.add(jet);
    return { jet, uniforms };
  });
  // Fire lights up whatever stands beside it.
  const light = new THREE.PointLight(0xffffff, 0, 14, 1.5);
  scene.add(light);
  let next = 0;

  return {
    /** One jet of fire from this place on the stage, for some `seconds`. */
    fire(x, y, z, { tall = 4, seconds = 1.1 } = {}) {
      const { jet, uniforms } = jets[next];
      next = (next + 1) % FLAMES;
      uniforms.place.value.set(x, y, z);
      uniforms.tall.value = tall;
      uniforms.life.value = seconds;
      uniforms.age.value = 0;
      jet.visible = true;
    },
    clear() {
      jets.forEach(({ jet }) => (jet.visible = false));
      light.intensity = 0;
    },
    update(delta) {
      let power = 0;
      light.position.set(0, 0, 0);
      const lit = jets.filter(({ jet, uniforms }) => {
        if (!jet.visible) return false;
        uniforms.age.value += delta;
        jet.visible = uniforms.age.value < uniforms.life.value;
        return jet.visible;
      });
      for (const { uniforms } of lit) {
        const { age, life, place, tall } = uniforms;
        light.position.addScaledVector(place.value, 1 / lit.length);
        light.position.y += (tall.value * 0.4) / lit.length;
        const on = Math.min(1, age.value * 8) * Math.min(1, (life.value - age.value) * 4);
        power = Math.max(power, on * (0.85 + 0.15 * Math.sin(age.value * 47)));
      }
      // Between two jets that stand far apart it would burn whoever is in the middle, so
      // it steps back and lights them all.
      const apart = lit.map(({ uniforms }) => Math.abs(uniforms.place.value.x - light.position.x));
      const back = Math.max(0, ...apart);
      light.position.z += back * 0.9;
      light.position.y += back * 0.25;
      light.color.copy(palette.primary);
      light.intensity = power * 26;
    },
  };
}

/* ---- Fireworks ---- */

const SHELLS = 7;
// How long a shell climbs before it goes off.
const CLIMB = 0.55;

/** Rockets that climb behind the stage and open into a ball of falling sparks. */
export function createFireworks({ scene, track, palette, compact, onBang }) {
  const each = compact ? 46 : 130;
  const count = SHELLS * each;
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
    // Per shell: where it opens and how wide, when it was lit, and its two colours.
    places: { value: Array.from({ length: SHELLS }, () => new THREE.Vector4()) },
    lit: { value: new Float32Array(SHELLS).fill(-99) },
    tints: { value: Array.from({ length: SHELLS }, () => new THREE.Color()) },
    tips: { value: Array.from({ length: SHELLS }, () => new THREE.Color()) },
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
        uniform vec4 places[${SHELLS}];
        uniform float lit[${SHELLS}];
        uniform vec3 tints[${SHELLS}], tips[${SHELLS}];
        attribute vec4 seed;
        varying vec3 vColor;
        varying vec2 vAt;
        // Where a spark is this long after the bang: thrown out, slowed by the air, falling.
        vec3 flight(vec3 way, float t) {
          return way * (1.0 - exp(-2.3 * t)) / 2.3 - vec3(0.0, 1.15, 0.0) * t * t * 0.62;
        }
        void main() {
          int one = gl_InstanceID % ${SHELLS};
          float age = clock - lit[one] - ${CLIMB.toFixed(2)};
          vec4 place = places[one];
          vAt = position.xy;
          vec3 from, to;
          float thick, power;
          if (age < 0.0) {
            // The climb: a few sparks chase each other up.
            float t = clamp(1.0 + age / ${CLIMB.toFixed(2)} - seed.x * 0.22, 0.0, 1.0);
            float ease = 1.0 - (1.0 - t) * (1.0 - t);
            float wobble = (seed.y - 0.5) * 0.1;
            to = vec3(place.x + wobble, mix(place.y - 7.0, place.y, ease), place.z);
            from = to - vec3(0.0, 0.5 * (1.0 - t) + 0.05, 0.0);
            thick = 0.03;
            power = seed.w < 0.3 && t > 0.01 ? (1.0 - seed.x) * 1.4 : 0.0;
            vColor = vec3(1.0, 0.85, 0.6) * power;
          } else {
            float a = seed.x * 6.2831853;
            float h = seed.y * 2.0 - 1.0;
            vec3 way = vec3(cos(a) * sqrt(1.0 - h * h), h, sin(a) * sqrt(1.0 - h * h));
            way *= place.w * (0.82 + 0.18 * seed.z);
            float life = 1.35 + 0.75 * seed.w;
            float t = min(age, life);
            to = place.xyz + flight(way, t);
            from = place.xyz + flight(way, max(0.0, t - 0.1 - 0.06 * t));
            thick = 0.034;
            float left = 1.0 - t / life;
            // They glitter as they burn out.
            float glitter = 0.6 + 0.4 * sin(clock * 34.0 + seed.x * 90.0);
            power = left * mix(1.0, glitter, smoothstep(0.35, 0.8, t / life));
            vColor = mix(tips[one], tints[one], smoothstep(0.0, 0.35, t / life)) * power * 2.6;
            // All in one place at first, so each one starts out faint.
            vColor *= 0.25 + 0.75 * smoothstep(0.02, 0.2, t);
          }
          vec3 spot = mix(from, to, position.y);
          vec3 side = normalize(cross(to - from + vec3(0.0001), cameraPosition - spot));
          spot += side * position.x * thick;
          gl_Position = power > 0.0
            ? projectionMatrix * viewMatrix * vec4(spot, 1.0)
            : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vColor;
        varying vec2 vAt;
        void main() {
          float core = (1.0 - abs(vAt.x)) * smoothstep(0.0, 0.8, vAt.y);
          gl_FragColor = vec4(vColor * core, 1.0);
          ${FINISH}
        }`,
    }),
  );
  const sky = new THREE.Mesh(shape, material);
  sky.frustumCulled = false;
  sky.visible = false;
  sky.renderOrder = 3;
  scene.add(sky);
  let next = 0;
  let until = -9;
  const waiting = [];

  return {
    clock: uniforms.clock,
    /** Sends up one rocket that opens at this place, after `wait` seconds. */
    launch(x, y, z, { wide = 6.5, wait = 0, color = 'primary' } = {}) {
      const at = uniforms.clock.value + wait;
      uniforms.places.value[next].set(x, y, z, wide);
      uniforms.lit.value[next] = at;
      uniforms.tints.value[next].copy(palette[color]);
      uniforms.tips.value[next].copy(palette.text);
      next = (next + 1) % SHELLS;
      until = Math.max(until, at + CLIMB + 2.2);
      waiting.push(at + CLIMB);
      sky.visible = true;
    },
    clear() {
      uniforms.lit.value.fill(-99);
      waiting.length = 0;
      sky.visible = false;
    },
    update(delta) {
      uniforms.clock.value += delta;
      if (!sky.visible) return;
      const now = uniforms.clock.value;
      while (waiting.length && Math.min(...waiting) <= now) {
        waiting.splice(waiting.indexOf(Math.min(...waiting)), 1);
        onBang?.();
      }
      if (now > until) sky.visible = false;
    },
  };
}

/* ---- Bursts of light ---- */

/** Rays that fly out of one place, with a ring of light racing ahead of them. */
export function createBurst({ scene, track, palette }) {
  const uniforms = {
    place: { value: new THREE.Vector3() },
    color: { value: new THREE.Color() },
    age: { value: 9 },
    size: { value: 12 },
    white: { value: palette.text },
  };
  const material = track(
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      vertexShader: `
        uniform vec3 place;
        uniform float size;
        varying vec2 vAt;
        void main() {
          vAt = position.xy * 2.0;
          vec4 view = viewMatrix * vec4(place, 1.0);
          view.xy += position.xy * size;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        uniform vec3 color, white;
        uniform float age, size;
        varying vec2 vAt;
        ${NOISE}
        void main() {
          float r = length(vAt);
          float t = age / 1.15;
          float turn = atan(vAt.y, vAt.x);
          float reach = 1.0 - exp(-t * 4.2);
          // Two sets of rays that turn against each other.
          float a = cloud(vec2(turn * 5.1 + 40.0 + t * 1.2, 3.0));
          float b = cloud(vec2(turn * 11.0 + 80.0 - t * 1.7, 9.0));
          float rays = pow(max(0.0, a * 0.6 + b * 0.55), 3.2);
          rays *= smoothstep(reach, reach * 0.15, r) * smoothstep(0.02, 0.14, r);
          float ring = exp(-pow((r - reach * 0.92) * size * 3.4, 2.0)) * (1.0 - t);
          // The flash in the middle stays the same size, however far the rays reach.
          float core = exp(-r * r * size * size * 0.42) * exp(-t * 6.0);
          float left = (1.0 - t) * (1.0 - t);
          vec3 light = color * (rays * 2.3 * left + ring * 0.42) + white * core * 2.0;
          light *= smoothstep(1.0, 0.82, r);
          // A little solid, so that gold light stays gold on a blue curtain.
          float solid = min(0.7, max(light.r, max(light.g, light.b)) * 0.75);
          gl_FragColor = vec4(light, solid);
          ${FINISH}
        }`,
    }),
  );
  const star = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1)), material);
  star.frustumCulled = false;
  star.visible = false;
  star.renderOrder = 4;
  star.layers.enable(APART);
  scene.add(star);

  return {
    /** One burst of light at this place. */
    flash(x, y, z, color, size = 12) {
      uniforms.place.value.set(x, y, z);
      uniforms.color.value.copy(color);
      uniforms.size.value = size;
      uniforms.age.value = 0;
      star.visible = true;
    },
    clear() {
      star.visible = false;
    },
    update(delta) {
      if (!star.visible) return;
      uniforms.age.value += delta;
      star.visible = uniforms.age.value < 1.15;
    },
  };
}
