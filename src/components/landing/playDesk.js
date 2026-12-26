import * as THREE from 'three';
import { createBuzzer } from '../stage/bigBuzzer.js';
import { NOT_MIRRORED } from '../stage/floor.js';
import { surface } from '../stage/shapes.js';

/**
 * The visitor's own desk, right in front of the camera, with a giant buzzer on it. It
 * follows the page's real button, which lies invisibly on top of the buzzer's cap.
 * Everything here is measured in caps: 1 is half the width of the cap.
 */

// The far edge of the desk is part of a circle this big, and lies this far behind the cap.
const ROUND = 15;
const BEHIND = 1.98;
const WIDE = 1.15;
// How far away the desk stands, and at which angle the camera looks down on it.
const FAR = 5;
const TILT = 0.62;
// The middle of the cap as the camera sees it.
const CAP_MIDDLE = 0.92;

/** A strip along the desk's far edge. `profile` holds how far in from it, and how high. */
const along = (profile, columns = 80) =>
  surface(
    columns,
    profile.length - 1,
    (u, v) => {
      const angle = (0.5 - u) * 2 * WIDE;
      const [inward, up] = profile[Math.round(v * (profile.length - 1))];
      const far = ROUND - inward;
      return [Math.sin(angle) * far, up, ROUND - BEHIND - Math.cos(angle) * far];
    },
    false,
  );

const tube = (inward, up, thick) =>
  along(
    Array.from({ length: 9 }, (_, i) => {
      const turn = (i / 8) * Math.PI * 2;
      return [inward + Math.cos(turn) * thick, up + Math.sin(turn) * thick];
    }),
  );

export function createPlayDesk(arena) {
  const { scene, mesh, mats, standard, palette, track } = arena;
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const wood = standard({ metalness: 0.35, roughness: 0.32, side: THREE.DoubleSide });
  const top = [
    [0, -1.4],
    [0, 0.06],
    [0.03, 0.17],
    [0.1, 0.25],
    [0.22, 0.28],
    [1.2, 0.28],
    [4, 0.28],
    [11.5, 0.28],
  ];
  mesh(along(top), wood, group);
  mesh(tube(0.05, 0.2, 0.05), mats.trim, group);
  mesh(tube(0.36, 0.29, 0.035), mats.strip, group);
  // The light that the buzzer's ring throws on the desk around it.
  const shine = { color: { value: new THREE.Color() } };
  const pool = mesh(
    new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2),
    track(
      new THREE.ShaderMaterial({
        uniforms: shine,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec2 vAt;
          void main() {
            vAt = position.xz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 color;
          varying vec2 vAt;
          void main() {
            float away = length(vAt);
            float glow = exp(-max(0.0, away - 1.7) * 1.3) * smoothstep(5.0, 3.0, away);
            // Only on the desk, not past its far edge.
            glow *= step(-1.75, vAt.y);
            gl_FragColor = vec4(color * glow, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    ),
    group,
    [0, 0.295, 0],
  );
  pool.renderOrder = 1;
  const buzzer = createBuzzer(arena);
  group.add(buzzer.group);
  group.traverse((item) => {
    // It is far too close to throw a shadow on the stage, or to be mirrored in it.
    item.castShadow = false;
    item.receiveShadow = false;
    item.layers.set(NOT_MIRRORED);
  });

  const ray = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  return {
    group,
    buzzer,
    recolor() {
      wood.color.copy(palette.raised).lerp(palette.void, 0.62);
    },
    /** Lights the desk around the buzzer. */
    light(color, level) {
      shine.color.value.copy(color).multiplyScalar(level);
    },
    /** Puts the cap where the page has its button: the middle and the width, in pixels. */
    place(camera, size, { x, y, width }) {
      ray.set((x / size.width) * 2 - 1, 1 - (y / size.height) * 2, 0.5).unproject(camera);
      ray.sub(camera.position).normalize();
      const depth = FAR * ray.dot(camera.getWorldDirection(ahead));
      const pixel = (2 * depth * Math.tan((camera.fov * Math.PI) / 360)) / size.height;
      group.scale.setScalar((width / 2) * pixel);
      group.position.copy(camera.position).addScaledVector(ray, FAR);
      group.rotation.set(
        TILT - Math.asin(Math.min(1, -ray.y)),
        Math.atan2(-ray.x, -ray.z),
        0,
        'YXZ',
      );
      group.translateY(-CAP_MIDDLE * group.scale.y);
      group.updateMatrixWorld(true);
    },
  };
}
