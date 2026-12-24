import * as THREE from 'three';
import { FINISH, NOISE } from './pyro.js';

const TAIL = 8;

/** A ball of fire that flies across the hall, faster and faster, and hits something. */
export function createComet({ scene, track, palette, isOn }) {
  const uniforms = {
    head: { value: new THREE.Vector3() },
    back: { value: new THREE.Vector3() },
    wide: { value: 1.5 },
    age: { value: 0 },
    inner: { value: palette.primary },
    outer: { value: palette.ember },
  };
  const material = track(
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform vec3 head, back;
        uniform float wide;
        varying vec2 vAt;
        varying float vLong;
        void main() {
          vec3 from = (viewMatrix * vec4(head, 1.0)).xyz;
          vec3 way = (viewMatrix * vec4(back, 1.0)).xyz - from;
          float far = max(length(way), 0.001);
          vec2 along = normalize(way.xy + vec2(0.0001));
          // Some room ahead of it, for its glow.
          float down = mix(-wide, far, position.y);
          vec3 at = from + way / far * down;
          at.xy += vec2(-along.y, along.x) * position.x * wide;
          vAt = vec2(position.x, down / wide);
          vLong = far / wide;
          gl_Position = projectionMatrix * vec4(at, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 inner, outer;
        uniform float age;
        varying vec2 vAt;
        varying float vLong;
        ${NOISE}
        void main() {
          float t = clamp(vAt.y / vLong, 0.0, 1.0);
          float lick = cloud(vec2(vAt.x * 3.0, vAt.y * 2.0 - age * 26.0)) * 0.6
            + cloud(vec2(vAt.x * 8.0 + 9.0, vAt.y * 4.5 - age * 40.0)) * 0.4;
          float x = abs(vAt.x + (lick - 0.5) * 0.6 * t) / (0.5 * (1.0 - t * 0.5));
          float tail = smoothstep(-0.1, 0.1, vAt.y) * (1.0 - smoothstep(0.1, 1.0, x));
          tail *= pow(1.0 - t, 1.3) * (0.35 + lick);
          float heat = tail + exp(-dot(vAt, vAt) * 7.0) * 1.7;
          vec3 color = outer * smoothstep(0.03, 0.4, heat);
          color = mix(color, inner * 1.4, smoothstep(0.3, 0.7, heat));
          color = mix(color, vec3(3.6, 3.4, 3.0), smoothstep(0.8, 1.4, heat));
          float solid = smoothstep(0.02, 0.4, heat);
          gl_FragColor = vec4(color * solid, solid * 0.8);
          ${FINISH}
        }`,
    }),
  );
  const ball = new THREE.Mesh(track(new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0)), material);
  ball.frustumCulled = false;
  ball.visible = false;
  ball.renderOrder = 7;
  scene.add(ball);
  const start = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const way = new THREE.Vector3();
  let seconds = 1;

  return {
    /** It leaves `from` and is at `to` after so many seconds. */
    fly(from, to, time) {
      if (!isOn('fire')) return;
      start.copy(from);
      goal.copy(to);
      seconds = time;
      uniforms.age.value = 0;
      ball.visible = true;
    },
    clear() {
      ball.visible = false;
    },
    update(delta) {
      if (!ball.visible) return;
      uniforms.age.value += delta;
      const part = uniforms.age.value / seconds;
      ball.visible = part < 1;
      const { head, back } = uniforms;
      head.value.lerpVectors(start, goal, Math.min(1, part) ** 1.6);
      way.subVectors(start, goal).normalize();
      const far = Math.min(TAIL, head.value.distanceTo(start) + 0.4);
      back.value.copy(head.value).addScaledVector(way, far);
    },
  };
}
