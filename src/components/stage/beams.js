import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOT_MIRRORED } from './floor.js';

/**
 * Three moving spotlights over the middle of the stage. They rest on the stage,
 * and swing to whoever has the floor.
 */
const DOWN = new THREE.Vector3(0, -1, 0);

export function createBeams({ scene, track, palette, mats, still }) {
  // A flat strip that always turns its face to the viewer, so the light has soft
  // edges from every side, where a cone would show its outline.
  const strip = track(new THREE.PlaneGeometry(2, 1, 1, 10).translate(0, 0.5, 0));
  const flareShape = track(new THREE.PlaneGeometry(1, 1));
  const lampShape = track(
    new THREE.LatheGeometry(
      [
        [0, 0.5],
        [0.14, 0.49],
        [0.24, 0.42],
        [0.27, 0.3],
        [0.27, 0.1],
        [0.31, 0.06],
        [0.33, -0.02],
        [0.34, -0.36],
        [0.38, -0.4],
        [0.38, -0.46],
        [0.31, -0.46],
        [0.3, -0.4],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      40,
    ),
  );
  const lensShape = track(new THREE.CircleGeometry(0.31, 32).rotateX(Math.PI / 2));
  const armShape = track(new RoundedBoxGeometry(0.09, 0.66, 0.2, 2, 0.03));
  const barShape = track(new RoundedBoxGeometry(0.94, 0.1, 0.24, 2, 0.04));
  const rodShape = track(new THREE.CylinderGeometry(0.035, 0.035, 5, 8).translate(0, 2.5, 0));
  const clock = { value: 0 };
  // The colour that the theme gives them, or nothing: then they are warm white, like real ones.
  let chosen = '';
  // Almost white light colours nothing, so it doesn't have to be seen as much.
  let isPale = true;
  const lamp = new THREE.Color();

  const beams = [-4.7, 0, 4.7].map((x) => {
    const tint = new THREE.Color();
    const home = new THREE.Vector3(x, x ? 9.6 : 10.1, -0.6);
    const uniforms = {
      color: { value: tint },
      from: { value: home.clone() },
      to: { value: new THREE.Vector3(x * 0.4, 0, 1) },
      wide: { value: new THREE.Vector2(0.3, 1.7) },
      level: { value: 0 },
      clock,
    };
    const beam = new THREE.Mesh(
      strip,
      track(
        new THREE.ShaderMaterial({
          uniforms,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          vertexShader: `
            uniform vec3 from, to;
            uniform vec2 wide;
            varying vec2 vAt;
            varying vec3 vSpot;
            void main() {
              vec3 along = to - from;
              vec3 middle = from + along * position.y;
              vec3 side = normalize(cross(along, cameraPosition - middle));
              vSpot = middle + side * position.x * mix(wide.x, wide.y, position.y) * 1.3;
              vAt = position.xy;
              gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0);
            }`,
          fragmentShader: `
            uniform vec3 color;
            uniform float level, clock;
            varying vec2 vAt;
            varying vec3 vSpot;
            float puff(vec3 p) {
              return sin(p.x * 1.7 + sin(p.y * 1.3 + p.z)) * sin(p.y * 1.1 - p.x * 0.6 + sin(p.z * 1.4));
            }
            void main() {
              float core = pow(max(0.0, 1.0 - vAt.x * vAt.x), 2.2);
              // Along an edge a value can land just past 1, and a negative power is no light at all.
              float fade = smoothstep(0.0, 0.03, vAt.y) * pow(max(0.0, 1.0 - vAt.y), 1.25);
              // A little haze drifts through the light.
              float haze = 0.93 + 0.07 * puff(vSpot * 0.55 + vec3(clock * 0.1, -clock * 0.16, 0.0));
              gl_FragColor = vec4(color * core * (fade * 0.8 + 0.9 * exp(-vAt.y * 9.0)) * haze * level, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        }),
      ),
    );
    beam.frustumCulled = false;
    beam.renderOrder = 4;

    const lens = track(new THREE.MeshBasicMaterial());
    const head = new THREE.Group();
    const glass = new THREE.Mesh(lensShape, lens);
    glass.position.y = -0.42;
    head.add(new THREE.Mesh(lampShape, mats.dark), glass);
    // The bracket it swings in.
    const bracket = new THREE.Group();
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armShape, mats.dark);
      arm.position.set(side * 0.43, 0.24, 0);
      bracket.add(arm);
    }
    const bar = new THREE.Mesh(barShape, mats.dark);
    bar.position.y = 0.58;
    const rod = new THREE.Mesh(rodShape, mats.dark);
    rod.position.y = 0.6;
    bracket.add(bar, rod);
    head.position.copy(home);
    bracket.position.copy(home);

    // The lamp dazzles when it looks into the camera.
    const dazzle = track(
      new THREE.ShaderMaterial({
        uniforms: { color: { value: palette.text }, level: { value: 0 }, at: { value: home } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          uniform vec3 at;
          varying vec2 vUv;
          void main() {
            vUv = uv - 0.5;
            vec4 view = viewMatrix * vec4(at, 1.0);
            view.xy += position.xy * vec2(6.5, 3.2);
            view.z += 0.7;
            gl_Position = projectionMatrix * view;
          }`,
        fragmentShader: `
          uniform vec3 color;
          uniform float level;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv * vec2(6.5, 3.2);
            float halo = exp(-dot(p, p) * 2.6);
            float ray = exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 1.5);
            float edge = smoothstep(0.5, 0.3, max(abs(vUv.x), abs(vUv.y)));
            gl_FragColor = vec4(color * (halo * 0.22 + ray * 0.2) * level * edge, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    const flare = new THREE.Mesh(flareShape, dazzle);
    flare.frustumCulled = false;
    flare.renderOrder = 6;
    flare.layers.set(NOT_MIRRORED);
    scene.add(beam, head, bracket, flare);
    return {
      home,
      low: home.y,
      tint,
      uniforms,
      beam,
      lens,
      head,
      bracket,
      dazzle,
      aim: uniforms.to.value.clone(),
      level: 0,
    };
  });

  // The pool of light where they meet. One lamp is enough for all three.
  const pool = new THREE.SpotLight(0xffffff, 0, 24, 0.2, 0.75, 1.5);
  pool.position.set(0, 11, 2.5);
  scene.add(pool, pool.target);

  const goal = new THREE.Vector3();
  const heading = new THREE.Vector3();
  const seen = new THREE.Vector3();
  const middle = new THREE.Vector3(0, 1.5, 0);

  return {
    clock,
    /** `color` for all three, or nothing for warm white. */
    setColor(color) {
      chosen = color;
      isPale = !color || lamp.set(color).getHSL({}, THREE.SRGBColorSpace).l > 0.8;
    },
    /** Their colour, for the light on the wall behind the stage, and how strong it is there. */
    lamp,
    wash: () => (chosen ? (isPale ? 0.7 : 1) : 0),
    /** Hangs the lamps this much higher than usual. */
    hang(higher) {
      for (const { home, low, head, bracket } of beams) {
        home.y = low + higher;
        head.position.y = home.y;
        bracket.position.y = home.y;
      }
    },
    /**
     * Swings the lights onto `target` with this much `power`, or lets them rest.
     * `rest` is how much of their light is left then, `strength` how bright the
     * pool where they meet is, `tint` a colour of their own. `each` works them one by
     * one instead: `{ at, level }` for every lamp, taken over at once.
     */
    update(
      delta,
      camera,
      {
        target = null,
        power = 1,
        rest = 0,
        strength = 260,
        spread = 1.7,
        tint = null,
        each = null,
      } = {},
    ) {
      clock.value += delta;
      let brightest = 0;
      middle.set(0, 0, 0);
      if (!chosen) lamp.copy(palette.text).lerp(palette.primary, 0.22);
      beams.forEach((item, i) => {
        // They arrive a moment apart, like operators following the action.
        const swing = target ? 4.2 - i * 0.7 : 2.4;
        const ease = still || each ? 1 : 1 - Math.exp(-delta * swing);
        const own = each?.[i];
        item.level += ((own?.level ?? (target ? power : rest)) - item.level) * ease;
        item.tint.copy(tint || lamp);
        if (own) goal.set(own.at.x, own.at.y, own.at.z);
        else if (target) goal.set(target.x, target.y ?? 1.7, target.z);
        else {
          const drift = still ? 0 : Math.sin(clock.value * 0.24 + i * 2.1) * 0.9;
          // Coloured light rests behind the teams, so that nobody turns green.
          goal.set(item.home.x * 0.42 + drift, 0.4, chosen ? -3 : 1.2);
        }
        item.aim.lerp(goal, ease);
        middle.addScaledVector(item.aim, 1 / 3);
        heading.copy(item.aim).sub(item.home);
        const length = heading.length();
        heading.divideScalar(length);
        item.head.quaternion.setFromUnitVectors(DOWN, heading);
        item.uniforms.from.value.copy(item.home).addScaledVector(heading, 0.44);
        item.uniforms.to.value.copy(item.aim).addScaledVector(heading, 1.8);
        item.uniforms.wide.value.y = spread * (length / 10);
        item.uniforms.level.value = item.level * (isPale ? 0.3 : 0.42);
        item.beam.visible = item.level > 0.01;
        seen.copy(camera.position).sub(item.home).normalize();
        item.dazzle.uniforms.level.value = item.level * (0.25 + 0.75 * heading.dot(seen) ** 2);
        item.dazzle.uniforms.color.value = chosen ? item.tint : palette.text;
        item.lens.color.copy(item.dazzle.uniforms.color.value);
        item.lens.color.multiplyScalar(0.05 + item.level * 2.2);
        brightest = Math.max(brightest, item.level);
      });
      pool.position.set(middle.x * 0.4, 11, middle.z + 3.5);
      pool.target.position.copy(middle);
      pool.angle = 0.2 * (spread / 1.7);
      pool.color.copy(lamp);
      if (!isPale) pool.color.lerp(palette.text, 0.8);
      pool.intensity = brightest * brightest * strength;
    },
  };
}
