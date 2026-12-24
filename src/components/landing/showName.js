import * as THREE from 'three';
import { letterShapes } from '../stage/letters.js';
import { boltShape, clamp01, smooth } from '../stage/shapes.js';

/**
 * The name of the show in solid letters, with the bolt in front of it. It stands on
 * the front of the stage, and flies up over the big screen when the show moves on.
 */

// Where the name stands and hangs. `size` is the type size, `bend` how much it curves.
const FRONT = { size: 1.72, y: 0.36, z: 5.3, bend: 30, deep: 1.3 };
const TOP = { size: 0.84, y: 7.34, z: -2.45, bend: 15, deep: 1 };
// How long a glint takes to run along the whole name, in seconds.
const GLINT = 1.5;
// In parts of the type size.
const CAP = 0.75;
const BOLT = { wide: 0.6, gap: 0.16, tall: 1.02 };

export function createShowName({ track, palette, scene }) {
  const group = new THREE.Group();
  scene.add(group);
  const sides = track(new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.24 }));
  const word = letterShapes({ size: 1, depth: 0.2 });
  const first = word[0];
  const glint = { value: 99 };
  const wordWide = word.at(-1).x - first.x + 0.9;
  const whole = wordWide + BOLT.wide + BOLT.gap;

  const bolt = new THREE.ExtrudeGeometry(boltShape(BOLT.tall), {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 3,
  }).translate(0, CAP / 2, -0.1);

  // Narrow windows get a smaller name on the stage, or its ends would be cut off.
  let front = FRONT;

  const items = [
    { geometry: bolt, x: -whole / 2 + BOLT.wide / 2 },
    ...word.map(({ geometry, x }) => ({
      geometry,
      x: x + (whole - wordWide) / 2,
    })),
  ].map(({ geometry, x }) => {
    // Turns about its middle, not about its foot.
    track(geometry).translate(0, -CAP / 2, 0);
    const face = track(
      new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.45, envMapIntensity: 0.35 }),
    );
    face.customProgramCacheKey = () => 'show-name';
    face.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { glint, offset: { value: x } });
      shader.vertexShader = shader.vertexShader.replace(
        'void main() {',
        'varying vec3 vFace;\nvoid main() {\nvFace = position;',
      );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          'void main() {',
          'varying vec3 vFace;\nuniform float glint, offset;\nvoid main() {',
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
          // Lit from above, deeper at the foot, and now and then a glint runs across.
          totalEmissiveRadiance *= mix(0.72, 1.12, smoothstep(-0.42, 0.42, vFace.y));
          float band = vFace.x + vFace.y * 0.45 + offset - glint;
          totalEmissiveRadiance += (0.3 + totalEmissiveRadiance) * exp(-band * band * 34.0) * 1.5;`,
        );
    };
    const letter = new THREE.Mesh(geometry, [face, sides]);
    letter.castShadow = true;
    letter.receiveShadow = true;
    group.add(letter);
    return { letter, face, x };
  });

  const placeIn = ({ size, y, z, bend }, x) => {
    const at = x * size;
    return [at, y + (CAP / 2) * size, z + (at * at) / (2 * bend), -at / bend];
  };

  return {
    group,
    count: items.length,
    /** Where a letter is now, in the world. */
    spotOf: (index, into = new THREE.Vector3()) => items[index].letter.getWorldPosition(into),
    /** The letters themselves, for somebody who presses one. */
    meshes: items.map(({ letter }) => letter),
    /** Sizes the name on the stage: 1 is as designed. */
    setSize(size) {
      front = { ...FRONT, size: FRONT.size * size };
    },
    /** Lets a glint run over the letters, `since` seconds after it began. */
    shine(since) {
      const isOn = since >= 0 && since < GLINT;
      glint.value = isOn ? (since / GLINT - 0.5) * (whole + 2) : 99;
    },
    /**
     * `flight` is 0 on the stage and 1 over the screen. Each letter goes in its turn.
     * `higher` lifts the hanging name out of the way of a close-up.
     */
    move(flight, clock = 0, higher = 0) {
      items.forEach(({ letter, x }, i) => {
        const t = smooth(clamp01(flight * 1.5 - (i / items.length) * 0.5));
        const from = placeIn(front, x);
        const to = placeIn(TOP, x);
        const [px, py, pz, turn] = from.map((value, k) => value + (to[k] - value) * t);
        const up = Math.sin(t * Math.PI);
        letter.position.set(px * (1 + up * 0.12), py + up * 1.3 + t * higher, pz);
        // Hanging, they sway a little; on the stage they stand still.
        letter.rotation.set(-t * Math.PI * 2, turn, t * Math.sin(clock * 0.8 + i * 0.7) * 0.012);
        const size = front.size + (TOP.size - front.size) * t;
        const deep = front.deep + (TOP.deep - front.deep) * t;
        letter.scale.set(size, size, size * deep);
      });
    },
    /** Lights the letters, each by `levelOf(index)`: 0 off, 1 on, more in a flash. */
    light(levelOf) {
      sides.color.copy(palette.primary).multiplyScalar(0.55);
      items.forEach(({ face }, i) => {
        const level = levelOf(i);
        // Mostly its own light: under the show's white lamps gold would turn to sand.
        face.color.copy(palette.primary).multiplyScalar(0.06 + 0.16 * Math.min(1, level));
        face.emissive.copy(palette.primary);
        face.emissiveIntensity = 0.84 * level;
      });
    },
  };
}
