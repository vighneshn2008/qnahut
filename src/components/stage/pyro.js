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

/**
 * Jets that shoot up from the stage: fire in the theme's main colour, or cold ones, the
 * white fog of a concert.
 */
export function createFlames({ scene, track, palette, compact, isOn, sizeOf }) {
  const shape = track(new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0));
  const jets = Array.from({ length: compact ? 4 : 12 }, (_, i) => {
    const uniforms = {
      place: { value: new THREE.Vector3() },
      tall: { value: 4 },
      age: { value: 9 },
      life: { value: 1 },
      seed: { value: i * 7.3 },
      cold: { value: 0 },
      inner: { value: palette.primary },
      outer: { value: palette.ember },
    };
    const material = track(
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        // It hides a part of what is behind it, so that fire keeps its colour everywhere.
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
          uniform float age, life, seed, cold;
          varying vec2 vAt;
          ${NOISE}
          // Tongues of fire: warped by a slower swirl, racing upwards.
          vec4 fire(float y, float reach, float tail) {
            float climb = y * 2.5 - age * 5.4;
            float swirl = cloud(vec2(vAt.x * 1.8 + seed, climb * 0.8)) - 0.5;
            vec2 bend = vec2(swirl, -swirl) * 1.6;
            float lick = cloud(vec2(vAt.x * 3.6 + seed, climb * 1.5) + bend) * 0.52;
            lick += cloud(vec2(vAt.x * 8.0 - seed, climb * 3.1) + bend * 1.7) * 0.31;
            lick += cloud(vec2(vAt.x * 17.0 + seed, climb * 6.4)) * 0.17;
            float wide = 0.09 + 0.5 * pow(y, 0.6);
            float x = abs(vAt.x + swirl * 0.85 * y) / wide;
            float top = y / max(0.05, reach);
            float heat = (1.0 - x * x) * (1.32 - 0.95 * top);
            heat += (lick - 0.52) * (0.55 + 2.1 * y);
            heat *= 1.0 - smoothstep(0.86, 1.08, top + (0.5 - lick) * 0.4);
            // It goes out from below.
            heat *= smoothstep(tail * 1.15 - 0.12, tail * 1.15 + 0.1, y + 0.12 * lick);
            vec3 color = outer * smoothstep(0.04, 0.36, heat);
            color = mix(color, inner * 1.25, smoothstep(0.3, 0.66, heat));
            color = mix(color, mix(inner, vec3(1.0), 0.7) * 2.1, smoothstep(0.78, 1.2, heat));
            float solid = smoothstep(0.04, 0.34, heat);
            return vec4(color * solid, solid * 0.9);
          }
          // Fog: a cone of small clouds that billows out as it climbs, and thins.
          vec4 fog(float y, float reach, float tail) {
            float climb = y * 2.0 - age * 3.4;
            float swirl = cloud(vec2(vAt.x * 1.5 + seed, climb * 0.7)) - 0.5;
            vec2 bend = vec2(swirl, swirl) * 1.4;
            float puff = cloud(vec2(vAt.x * 2.6 + seed, climb * 1.3) + bend) * 0.46;
            puff += cloud(vec2(vAt.x * 5.8 - seed, climb * 2.9) + bend * 1.5) * 0.32;
            puff += cloud(vec2(vAt.x * 13.0 + seed, climb * 6.2)) * 0.22;
            float wide = 0.07 + 0.72 * pow(y, 0.9);
            float x = abs(vAt.x + swirl * 0.5 * y) / wide;
            float top = y / max(0.05, reach);
            float thick = (1.1 - x) * 1.05 + (puff - 0.52) * (1.2 + 2.2 * y);
            thick *= 1.0 - smoothstep(0.62, 1.05, top + (0.5 - puff) * 0.55);
            thick *= smoothstep(tail * 0.9 - 0.2, tail * 0.9 + 0.2, y + 0.3 * puff);
            float solid = smoothstep(0.12, 0.95, thick) * mix(0.66, 0.4, y) * (1.0 - 0.8 * tail * tail);
            // Lit from below, with darker folds between the clouds.
            float shade = mix(0.5, 1.05, puff) * mix(1.25, 0.8, y);
            return vec4(mix(vec3(0.62, 0.68, 0.84), vec3(1.0), shade) * shade * solid, solid);
          }
          void main() {
            float y = clamp(vAt.y, 0.0, 1.0);
            // The jet leaves the nozzle, stands, and is turned off.
            float front = smoothstep(0.0, mix(0.2, 0.34, cold), age);
            float tail = smoothstep(life - 0.45, life, age);
            float reach = front * (0.9 + 0.1 * sin(age * 21.0 + seed));
            gl_FragColor = cold > 0.5 ? fog(y, reach, tail) : fire(y, reach, tail);
            gl_FragColor *= smoothstep(1.0, 0.8, abs(vAt.x)) * smoothstep(1.0, 0.9, y);
            ${FINISH}
          }`,
      }),
    );
    const jet = new THREE.Mesh(shape, material);
    jet.frustumCulled = false;
    jet.visible = false;
    jet.renderOrder = 4;
    scene.add(jet);
    return { jet, uniforms, isOn: false };
  });
  // Fire lights up whatever stands beside it.
  const light = new THREE.PointLight(0xffffff, 0, 14, 1.5);
  scene.add(light);
  let next = 0;

  return {
    /** One jet from this place on the stage, after `wait` and for some `seconds`. */
    fire(x, y, z, { tall = 4, seconds = 1.1, wait = 0, cold = false } = {}) {
      if (!isOn(cold ? 'smoke' : 'fire')) return;
      const one = jets[next];
      next = (next + 1) % jets.length;
      one.isOn = true;
      one.uniforms.place.value.set(x, y, z);
      one.uniforms.tall.value = sizeOf(tall);
      one.uniforms.life.value = seconds;
      one.uniforms.cold.value = cold ? 1 : 0;
      one.uniforms.age.value = -wait;
    },
    clear() {
      jets.forEach((one) => {
        one.isOn = false;
        one.jet.visible = false;
      });
      light.intensity = 0;
    },
    update(delta) {
      let power = 0;
      light.position.set(0, 0, 0);
      const lit = jets.filter((one) => {
        if (!one.isOn) return false;
        const { age, life, cold } = one.uniforms;
        age.value += delta;
        one.isOn = age.value < life.value;
        one.jet.visible = one.isOn && age.value > 0;
        return one.jet.visible && !cold.value;
      });
      for (const { uniforms } of lit) {
        const { age, life, place, tall } = uniforms;
        light.position.addScaledVector(place.value, 1 / lit.length);
        light.position.y += (tall.value * 0.4) / lit.length;
        const on = Math.min(1, age.value * 8) * Math.min(1, (life.value - age.value) * 4);
        power = Math.max(power, on * (0.85 + 0.15 * Math.sin(age.value * 47)));
      }
      // It stays behind whoever stands in front of the jets: a warm edge, not a burnt face.
      light.position.y += 0.7;
      light.color.copy(palette.primary);
      light.intensity = power * 22;
    },
  };
}

/* ---- Fireworks ---- */

const SHELLS = 12;
// How long a shell climbs before it goes off.
const CLIMB = 0.55;

/** Rockets that climb behind the stage and open into a ball of falling sparks. */
export function createFireworks({ scene, track, palette, compact, isOn, sizeOf, onBang }) {
  const each = compact ? 46 : 190;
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
            thick = 0.022;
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
            from = place.xyz + flight(way, max(0.0, t - 0.17 - 0.1 * t));
            thick = 0.021;
            float left = 1.0 - t / life;
            // They glitter as they burn out.
            float glitter = 0.6 + 0.4 * sin(clock * 34.0 + seed.x * 90.0);
            power = left * mix(1.0, glitter, smoothstep(0.35, 0.8, t / life));
            vColor = mix(tips[one], tints[one], smoothstep(0.0, 0.3, t / life)) * power * 4.2;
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
          float core = (1.0 - abs(vAt.x)) * vAt.y * vAt.y;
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
      if (!isOn('fireworks')) return;
      const at = uniforms.clock.value + wait;
      uniforms.places.value[next].set(x, y, z, sizeOf(wide));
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

const BURST_SECONDS = 1.15;

/** Rays that fly out of one place, with a ring of light racing ahead of them. */
function createStar({ scene, track, palette }, geometry) {
  const uniforms = {
    place: { value: new THREE.Vector3() },
    color: { value: new THREE.Color() },
    age: { value: 9 },
    size: { value: 12 },
    power: { value: 1 },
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
        uniform float age, size, power;
        varying vec2 vAt;
        ${NOISE}
        void main() {
          float r = length(vAt);
          float t = age / ${BURST_SECONDS.toFixed(2)};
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
          // White only for an instant: after that it is all one colour.
          vec3 heart = mix(white, color, smoothstep(0.0, 0.16, t));
          vec3 light = color * (rays * 2.3 * left + ring * 0.42) + heart * core * 2.0;
          light *= smoothstep(1.0, 0.82, r) * power;
          // A little solid, so that gold light stays gold on a blue curtain.
          float solid = min(0.7, max(light.r, max(light.g, light.b)) * 0.75);
          gl_FragColor = vec4(light, solid);
          ${FINISH}
        }`,
    }),
  );
  const star = new THREE.Mesh(geometry, material);
  star.frustumCulled = false;
  star.visible = false;
  star.renderOrder = 4;
  star.layers.enable(APART);
  scene.add(star);
  return { star, uniforms };
}

/** Up to three of them at a time. */
export function createBurst(arena) {
  const geometry = arena.track(new THREE.PlaneGeometry(1, 1));
  const stars = [0, 1, 2].map(() => createStar(arena, geometry));
  let next = 0;

  return {
    /** One burst of light at this place. */
    flash(x, y, z, color, size = 12) {
      if (!arena.isOn('flashes')) return;
      const { star, uniforms } = stars[next];
      next = (next + 1) % stars.length;
      uniforms.place.value.set(x, y, z);
      uniforms.color.value.copy(color);
      uniforms.size.value = size;
      uniforms.power.value = arena.softly(1);
      uniforms.age.value = 0;
      star.visible = true;
    },
    clear() {
      stars.forEach(({ star }) => (star.visible = false));
    },
    update(delta) {
      for (const { star, uniforms } of stars) {
        if (!star.visible) continue;
        uniforms.age.value += delta;
        star.visible = uniforms.age.value < BURST_SECONDS;
      }
    },
  };
}
