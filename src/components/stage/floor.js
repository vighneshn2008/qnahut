import * as THREE from 'three';

/**
 * The stage floor: polished tiles that mirror the set, with a light in every
 * tile. `wave` sends a ring of light across them, tile by tile.
 */

/** What only the camera sees (not the mirror), and what only the mirror sees. */
export const NOT_MIRRORED = 1;
export const ONLY_MIRRORED = 2;
/** A scene of its own, apart from the stage: the camera sees the one or the other. */
export const APART = 3;

const WAVES = 3;
const UP = new THREE.Vector3(0, 1, 0);

export function createFloor({ renderer, scene, camera, track, isOn }) {
  const target = track(
    new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    }),
  );
  const twin = new THREE.PerspectiveCamera();
  twin.layers.enable(ONLY_MIRRORED);
  camera.layers.enable(NOT_MIRRORED);

  const uniforms = {
    mirror: { value: target.texture },
    mirrorMatrix: { value: new THREE.Matrix4() },
    mirrorHeight: { value: 0 },
    shine: { value: 0 },
    // How much the floor mirrors, and how blurred, by the theme's choice.
    polish: { value: 1 },
    haze: { value: 1.2 },
    // The tiles run in rings around `origin`; the outermost ring on stage ends at `reach`.
    origin: { value: new THREE.Vector2() },
    reach: { value: new THREE.Vector2(7.2, 7.2) },
    rings: { value: 7 },
    // Per wave: where it started (x, z), how far it has come and how bright it is.
    waves: { value: Array.from({ length: WAVES }, () => new THREE.Vector4()) },
    tints: { value: Array.from({ length: WAVES }, () => new THREE.Color()) },
  };

  const material = track(new THREE.MeshLambertMaterial());
  material.customProgramCacheKey = () => 'stage-floor';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vSpot;\nvoid main() {')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `
        varying vec3 vSpot;
        uniform sampler2D mirror;
        uniform mat4 mirrorMatrix;
        uniform float mirrorHeight, shine, rings, polish, haze;
        uniform vec2 origin, reach;
        uniform vec4 waves[${WAVES}];
        uniform vec3 tints[${WAVES}];
        void main() {`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        vec2 disc = (vSpot.xz - origin) / reach;
        float out01 = length(disc);
        float ring = floor(out01 * rings);
        float count = max(6.0, floor(6.2832 * (ring + 0.5)));
        float slide = ring * 0.137;
        float turn = atan(disc.x, disc.y) / 6.2831853 + 0.5 + slide;
        float seat = floor(turn * count);
        vec2 cell = vec2(fract(out01 * rings), fract(turn * count));
        // How far this point is from the nearest joint, in metres.
        float size = min(reach.x, reach.y);
        vec2 gap = min(cell, 1.0 - cell) * vec2(size / rings, 6.2832 * out01 * size / count);
        float blur = 0.7 * (fwidth(vSpot.x) + fwidth(vSpot.z));
        float tile = smoothstep(0.0, 0.022 + blur, min(gap.x, gap.y) - 0.003);
        // The joints melt away beyond the stage, so the hall stays calm.
        float drawn = 1.0 - 0.8 * smoothstep(0.98, 1.25, out01);
        float joint = mix(1.0, tile, drawn);
        float kind = fract(sin(dot(vec2(ring, mod(seat, count)), vec2(41.3, 289.1))) * 43758.5453);

        // The reflection, smeared a little towards the viewer as on real polish.
        vec4 shot = mirrorMatrix * vec4(vSpot.x, mirrorHeight, vSpot.z, 1.0);
        vec2 at = shot.xy / shot.w;
        float soft = haze * (1.0 + mix(0.5, kind, drawn * drawn) * 1.2);
        vec3 seen = textureLod(mirror, at, soft).rgb * 0.4;
        seen += textureLod(mirror, at + vec2(0.0, 0.012), soft + 0.6).rgb * 0.24;
        seen += textureLod(mirror, at - vec2(0.0, 0.012), soft + 0.6).rgb * 0.24;
        seen += textureLod(mirror, at + vec2(0.0, 0.03), soft + 1.4).rgb * 0.12;
        float facing = saturate(dot(normal, normalize(vViewPosition)));
        float sheen = (0.3 + 0.7 * pow(1.0 - facing, 2.2)) * shine * polish * (0.85 + 0.3 * kind * drawn);
        outgoingLight *= (1.0 + (kind - 0.5) * 0.12 * drawn) * (0.95 + 0.05 * joint);
        outgoingLight += seen * sheen * (0.92 + 0.08 * joint);

        // Every tile lights up as a whole.
        float middle = ((seat + 0.5) / count - 0.5 - slide) * 6.2831853;
        vec2 heart = origin + reach * (ring + 0.5) / rings * vec2(sin(middle), cos(middle));
        for (int i = 0; i < ${WAVES}; i++) {
          if (waves[i].w < 0.002) continue;
          float behind = waves[i].z - distance(heart, waves[i].xy);
          float lit = behind < 0.0 ? exp(-behind * behind * 2.2) : exp(-behind * 0.85);
          outgoingLight += tints[i] * lit * waves[i].w * (0.7 + 0.3 * tile) * (0.6 + 0.4 * kind);
        }
        #include <opaque_fragment>`,
      );
  };

  /* ---- The mirror: the scene again, from below the floor ---- */
  const place = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const plane = new THREE.Plane();
  const cut = new THREE.Vector4();
  const corner = new THREE.Vector4();

  function drawMirror() {
    if (!uniforms.shine.value) return;
    const height = uniforms.mirrorHeight.value;
    camera.updateMatrixWorld();
    place.setFromMatrixPosition(camera.matrixWorld);
    camera.getWorldDirection(aim);
    twin.position.set(place.x, 2 * height - place.y, place.z);
    twin.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    twin.up.y *= -1;
    twin.lookAt(twin.position.x + aim.x, twin.position.y - aim.y, twin.position.z + aim.z);
    twin.updateMatrixWorld();
    const { elements } = twin.projectionMatrix.copy(camera.projectionMatrix);
    // The mirrored camera is upside down, so a sideways shift points the other way.
    elements[8] *= -1;
    uniforms.mirrorMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(twin.projectionMatrix)
      .multiply(twin.matrixWorldInverse);

    // Cuts away everything below the floor (http://www.terathon.com/code/oblique.html).
    plane.setFromNormalAndCoplanarPoint(UP, place.set(0, height, 0));
    plane.applyMatrix4(twin.matrixWorldInverse);
    cut.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    corner.set(
      (Math.sign(cut.x) + elements[8]) / elements[0],
      (Math.sign(cut.y) + elements[9]) / elements[5],
      -1,
      (1 + elements[10]) / elements[14],
    );
    cut.multiplyScalar(2 / cut.dot(corner));
    elements[2] = cut.x;
    elements[6] = cut.y;
    elements[10] = cut.z + 1 - 0.003;
    elements[14] = cut.w;

    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, twin);
    renderer.shadowMap.autoUpdate = true;
  }

  /* ---- Waves of light ---- */
  const waves = uniforms.waves.value.map((at, i) => ({
    at,
    tint: uniforms.tints.value[i],
    age: 99,
    speed: 9,
    life: 1.6,
    power: 0,
  }));
  let next = 0;

  return {
    material,
    /** The tiles run in `rings` around the stage's middle, and mirror at its height. */
    setStage({ x = 0, z = 0, width, depth = width, height, rings = 7 }) {
      uniforms.origin.value.set(x, z);
      uniforms.reach.value.set(width, depth);
      uniforms.rings.value = rings;
      uniforms.mirrorHeight.value = height;
    },
    /** `shine` 0 takes the mirror away, for devices that can't spare the time. */
    setQuality(width, height, shine) {
      uniforms.shine.value = shine;
      target.setSize(Math.max(4, Math.round(width)), Math.max(4, Math.round(height)));
    },
    drawMirror,
    /** 'polished', a clear 'mirror', or 'matte'. */
    setKind(name) {
      uniforms.polish.value = { mirror: 2, matte: 0.22 }[name] ?? 1;
      uniforms.haze.value = { mirror: 0.35, matte: 2.4 }[name] ?? 1.2;
    },
    wave(x, z, color, { power = 1, speed = 9, life = 1.6 } = {}) {
      if (!isOn('ripples')) return;
      const wave = waves[next];
      next = (next + 1) % WAVES;
      wave.at.set(x, z, 0, 0);
      wave.tint.copy(color);
      Object.assign(wave, { age: 0, power, speed, life });
    },
    calm() {
      waves.forEach((wave) => {
        wave.age = 99;
        wave.at.w = 0;
      });
    },
    update(delta) {
      for (const wave of waves) {
        if (wave.age > wave.life) {
          wave.at.w = 0;
          continue;
        }
        wave.age += delta;
        const left = Math.max(0, 1 - wave.age / wave.life);
        wave.at.z = wave.age * wave.speed;
        wave.at.w = wave.power * left * left * Math.min(1, wave.age * 20);
      }
    },
  };
}
