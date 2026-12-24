import * as THREE from 'three';
import { createCrowd } from '../stage/crowd.js';

/**
 * What the quiz master sees: rows of people rising into the dark, and hundreds of
 * phones held up behind them. Only there while the camera looks out from the stage.
 */
const PHONES = 420;

export function createHall(arena) {
  const { scene, track, palette } = arena;
  const rows = Array.from({ length: 4 * 25 }, (_, k) => {
    const row = Math.floor(k / 25);
    const i = k % 25;
    return {
      x: (i - 12 + (row % 2) * 0.5) * 1.16 + Math.sin(i * 7.3 + row) * 0.14,
      y: 0.5 + row * 0.34 + Math.sin(i * 3.7 + row * 2) * 0.08,
      z: 12.3 + row * 1.3 - (i - 12) ** 2 * 0.012,
      size: 1 + Math.sin(i * 5.1 + row * 4) * 0.06,
      phase: i * 2.4 + row * 1.7,
    };
  });
  const crowd = createCrowd(arena, rows);

  const places = new Float32Array(PHONES * 3);
  const seeds = new Float32Array(PHONES);
  for (let i = 0; i < PHONES; i += 1) {
    const deep = Math.random() ** 0.8;
    const z = 13 + deep * 30;
    places.set(
      [(Math.random() - 0.5) * (34 + deep * 40), 1.7 + deep * 7 + Math.random(), z],
      i * 3,
    );
    seeds[i] = Math.random();
  }
  const shape = track(new THREE.BufferGeometry());
  shape.setAttribute('position', new THREE.BufferAttribute(places, 3));
  shape.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const uniforms = {
    clock: { value: 0 },
    size: { value: 1 },
    warm: { value: palette.primary },
    cold: { value: palette.text },
  };
  const lights = new THREE.Points(
    shape,
    track(
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          uniform float clock, size;
          attribute float seed;
          varying float vSeed;
          varying float vLevel;
          void main() {
            vec3 at = position;
            at.x += sin(clock * 1.5 + seed * 40.0) * 0.16;
            at.y += sin(clock * 1.1 + seed * 70.0) * 0.07;
            vec4 view = viewMatrix * vec4(at, 1.0);
            vSeed = seed;
            vLevel = 0.55 + 0.45 * sin(clock * (0.6 + seed) + seed * 90.0);
            gl_PointSize = size * (0.34 + 0.2 * seed) / -view.z;
            gl_Position = projectionMatrix * view;
          }`,
        fragmentShader: `
          uniform vec3 warm, cold;
          varying float vSeed;
          varying float vLevel;
          void main() {
            float r = length(gl_PointCoord - 0.5) * 2.0;
            float glow = exp(-r * r * 26.0) * 1.7 + exp(-r * r * 5.0) * 0.16;
            gl_FragColor = vec4(mix(cold, warm, step(0.62, vSeed)) * glow * vLevel, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    ),
  );
  lights.frustumCulled = false;
  scene.add(lights);
  crowd.hall.visible = false;
  lights.visible = false;

  return {
    recolor: () => crowd.recolor(),
    /** `isSeen` while the camera looks into the hall; `tall` is the picture's height. */
    update(clock, joy, isSeen, tall) {
      crowd.hall.visible = isSeen;
      lights.visible = isSeen;
      if (!isSeen) return;
      crowd.move(clock, joy);
      uniforms.clock.value = clock;
      uniforms.size.value = tall;
    },
  };
}
