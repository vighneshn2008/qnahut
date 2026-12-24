import * as THREE from 'three';
import { ball, join, line, loft, markPart } from './shapes.js';

/**
 * The audience: dark heads and shoulders between the camera and the stage, with
 * the light of the show along their edges. They get up when somebody wins.
 */

const SHOULDERS = [
  [-0.95, 0.33, 0.2],
  [-0.4, 0.4, 0.21],
  [-0.1, 0.4, 0.2],
  [0.03, 0.33, 0.18],
  [0.1, 0.19, 0.14],
  [0.16, 0.11, 0.11],
  [0.24, 0.1, 0.1],
];

const skull = (wide, tall, deep) => ball([wide, tall, deep], [0, 0.4, 0.01], 22, 16);
const ears = () => [-1, 1].map((side) => ball([0.045, 0.07, 0.04], [side * 0.235, 0.35, 0], 10, 8));

// They are seen from behind, so their hair tells them apart.
const HEADS = [
  // Short.
  () => [skull(0.245, 0.25, 0.25), ...ears()],
  // In a bun.
  () => [skull(0.245, 0.24, 0.25), ball([0.115, 0.105, 0.115], [0, 0.7, 0.03], 14, 10), ...ears()],
  // Long, over the shoulders.
  () => [
    skull(0.26, 0.25, 0.25),
    loft(
      [
        [-0.2, 0.17, 0.05, 0.17],
        [-0.15, 0.25, 0.08, 0.16],
        [0.05, 0.285, 0.13, 0.1],
        [0.28, 0.275, 0.2, 0.04],
        [0.46, 0.25, 0.23, 0.02],
      ],
      { around: 22 },
    ),
  ],
  // Curly.
  () => [
    ball([0.3, 0.29, 0.29], [0, 0.45, 0.02], 22, 16),
    ...Array.from({ length: 11 }, (_, i) => {
      const angle = -0.55 + (i / 10) * (Math.PI + 1.1);
      return ball(
        [0.088, 0.088, 0.1],
        [Math.cos(angle) * 0.265, 0.45 + Math.sin(angle) * 0.255, 0.03],
        10,
        8,
      );
    }),
  ],
  // Spiky.
  () => [
    skull(0.245, 0.24, 0.25),
    ...[-0.9, -0.45, 0, 0.45, 0.9].map((angle) =>
      loft(
        [
          [0, 0.085, 0.085],
          [0.1, 0.05, 0.05],
          [0.18, 0.006, 0.006],
        ],
        { around: 10 },
      )
        .translate(0, 0.21, 0)
        .rotateZ(-angle)
        .translate(0, 0.4, 0.02),
    ),
    ...ears(),
  ],
];

/** A raised arm with an open hand, standing on its shoulder. */
function raisedArm() {
  const shapes = [
    line(
      [
        [0, -0.1, 0],
        [0.02, 0.22, 0],
        [0, 0.55, 0.02],
      ],
      0.068,
      { steps: 8, sides: 10 },
    ),
    ball([0.075, 0.09, 0.045], [0, 0.63, 0.02], 12, 8),
    line(
      [
        [0.05, 0.6, 0.02],
        [0.115, 0.65, 0.02],
      ],
      0.022,
      { steps: 3, sides: 6 },
    ),
  ];
  for (let i = 0; i < 4; i += 1) {
    const x = (i - 1.5) * 0.036;
    shapes.push(
      line(
        [
          [x, 0.66, 0.02],
          [x * 1.5, 0.78 - Math.abs(i - 1.6) * 0.016, 0.02],
        ],
        0.02,
        {
          steps: 3,
          sides: 6,
        },
      ),
    );
  }
  return join(shapes.map((shape) => markPart(shape, 0)));
}

export function createCrowd({ track, palette, scene }, people) {
  const glow = { value: new THREE.Color() };
  const edge = new THREE.Color();
  const material = track(new THREE.MeshLambertMaterial());
  material.customProgramCacheKey = () => 'crowd';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.glow = glow;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 glow;\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        `
        float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.4);
        float above = saturate(0.3 + 0.7 * dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
        outgoingLight = outgoingLight * 0.25 + glow * edge * above;
        #include <opaque_fragment>`,
      );
  };
  const dummy = new THREE.Object3D();
  const groups = HEADS.map((hair, kind) => {
    const members = people.filter((_, i) => (i * 7 + ((i / 5) | 0) * 2) % HEADS.length === kind);
    const shape = track(
      join([loft(SHOULDERS, { around: 20 }), ...hair()].map((part) => markPart(part, 0))),
    );
    const mesh = new THREE.InstancedMesh(shape, material, Math.max(1, members.length));
    mesh.count = members.length;
    return { mesh, members };
  });
  const eager = people.filter((_, i) => (i * 5) % 7 < 4);
  const armShape = track(raisedArm());
  const arms = new THREE.InstancedMesh(armShape, material, eager.length * 2);
  const hall = new THREE.Group();
  scene.add(hall);
  for (const mesh of [...groups.map((group) => group.mesh), arms]) {
    mesh.frustumCulled = false;
    hall.add(mesh);
  }
  const liftOf = (person, clock, joy) =>
    joy * (0.12 + Math.abs(Math.sin(clock * 6 + person.phase)) * 0.14);

  return {
    hall,
    recolor() {
      material.color.copy(palette.void).multiplyScalar(0.5);
      edge.copy(palette.raised).lerp(palette.text, 0.1).multiplyScalar(2.6);
    },
    /**
     * `joy` runs from 0, seated and quiet, to 1, arms in the air. `flash` is
     * lightning on the stage, which lights their edges.
     */
    move(clock, joy, flash = 0) {
      glow.value.copy(edge).multiplyScalar(1 + flash * 2.5);
      for (const { mesh, members } of groups) {
        members.forEach((person, i) => {
          const sway = Math.sin(clock * 0.8 + person.phase) * 0.03;
          dummy.position.set(person.x + sway, person.y + liftOf(person, clock, joy), person.z);
          dummy.rotation.set(0, Math.sin(person.phase * 3) * 0.35, sway * 0.8);
          dummy.scale.setScalar(person.size || 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
      dummy.scale.setScalar(1);
      arms.visible = joy > 0.01;
      if (!arms.visible) return;
      eager.forEach((person, i) => {
        const lift = liftOf(person, clock, joy);
        [-1, 1].forEach((side, k) => {
          const wave = Math.sin(clock * 7 + person.phase) * 0.1 * joy;
          dummy.position.set(person.x + side * 0.37, person.y - 1.1 + lift + joy, person.z);
          dummy.rotation.set(0, side > 0 ? 0 : Math.PI, 0);
          dummy.rotateZ(-0.1 - joy * 0.2 - wave);
          dummy.updateMatrix();
          arms.setMatrixAt(i * 2 + k, dummy.matrix);
        });
      });
      arms.instanceMatrix.needsUpdate = true;
    },
  };
}
