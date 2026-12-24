import * as THREE from 'three';

/**
 * The stage floor: tiles, boards or squares of light, as the theme likes it, with the set
 * shining softly in them. `wave` sends a ring of light across it, tile by tile.
 */

/** What only the camera sees (not the mirror), and what only the mirror sees. */
export const NOT_MIRRORED = 1;
export const ONLY_MIRRORED = 2;
/** A scene of its own, apart from the stage: the camera sees the one or the other. */
export const APART = 3;

const WAVES = 3;
const UP = new THREE.Vector3(0, 1, 0);

/**
 * What a theme can choose to lay. `made` is what the shader calls it, `polish` is how much
 * of the set shines in it, and `haze` how blurred that is.
 */
const KINDS = {
  polished: { made: 0, polish: 1, haze: 1.2 },
  matte: { made: 0, polish: 0.2, haze: 2.4 },
  wood: { made: 1, polish: 0.5, haze: 1.9 },
  checker: { made: 2, polish: 0.95, haze: 1.2 },
  grid: { made: 3, polish: 0.85, haze: 1 },
  dance: { made: 4, polish: 0.5, haze: 1.6 },
};
const OAK = new THREE.Color('#96602f');

export function createFloor({ renderer, scene, camera, track, palette, isOn, softly }) {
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
    // What it is made of, see KINDS.
    made: { value: 0 },
    polish: { value: 1 },
    haze: { value: 1.2 },
    // Its own lights: their colours, how bright they are, and the time.
    clock: { value: 0 },
    level: { value: 1 },
    light: { value: palette.primary },
    calm: { value: palette.raised },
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
        uniform int made;
        uniform float mirrorHeight, shine, rings, polish, haze, clock, level;
        uniform vec2 origin, reach;
        uniform vec3 light, calm;
        uniform vec4 waves[${WAVES}];
        uniform vec3 tints[${WAVES}];

        float chance(vec2 cell) {
          return fract(sin(dot(cell, vec2(41.3, 289.1))) * 43758.5453);
        }

        // What a square of the dance floor does: rest, glow a little, or shine.
        vec3 lamp(float which) {
          if (which < 0.45) return calm * 0.7;
          return which < 0.7 ? calm * 1.7 : light;
        }

        void main() {`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        vec2 onFloor = vSpot.xz - origin;
        vec2 disc = onFloor / reach;
        float out01 = length(disc);
        float blur = 0.7 * (fwidth(vSpot.x) + fwidth(vSpot.z));
        // The joints melt away beyond the stage, so the hall stays calm.
        float drawn = 1.0 - 0.8 * smoothstep(0.98, 1.25, out01);

        // Of the tile or board at this point: how far it is to the nearest joint, where its
        // middle lies, and a number of its own.
        float near, kind;
        vec2 heart;
        vec3 own = vec3(0.0);
        if (made == 0) {
          // Tiles in rings around the middle of the stage.
          float ring = floor(out01 * rings);
          float count = max(6.0, floor(6.2832 * (ring + 0.5)));
          float slide = ring * 0.137;
          float turn = atan(disc.x, disc.y) / 6.2831853 + 0.5 + slide;
          float seat = floor(turn * count);
          vec2 cell = vec2(fract(out01 * rings), fract(turn * count));
          float size = min(reach.x, reach.y);
          vec2 gap = min(cell, 1.0 - cell) * vec2(size / rings, 6.2832 * out01 * size / count);
          near = min(gap.x, gap.y);
          kind = chance(vec2(ring, mod(seat, count)));
          float middle = ((seat + 0.5) / count - 0.5 - slide) * 6.2831853;
          heart = reach * (ring + 0.5) / rings * vec2(sin(middle), cos(middle));
        } else if (made == 1) {
          // Long boards that run towards the audience, no two joints beside each other.
          vec2 board = vec2(0.36, 3.1);
          float row = floor(onFloor.x / board.x);
          float slide = chance(vec2(row, 3.0)) * board.y;
          vec2 at = vec2(onFloor.x, onFloor.y + slide) / board;
          vec2 gap = min(fract(at), 1.0 - fract(at)) * board;
          near = min(gap.x, gap.y);
          kind = chance(floor(at));
          heart = (floor(at) + 0.5) * board - vec2(0.0, slide);
          // The grain, as far as it can be seen.
          float bend = sin(onFloor.y * 1.9 + kind * 30.0) * 0.5 + sin(onFloor.y * 0.7 + kind * 9.0);
          float grain = sin((fract(at.x) + bend * 0.12) * 19.0 + kind * 40.0);
          grain += 0.6 * sin((fract(at.x) + bend * 0.07) * 47.0 + onFloor.y * 0.8);
          outgoingLight *= 1.0 + (kind - 0.5) * 0.5 * drawn;
          outgoingLight *= 1.0 + grain * 0.07 * smoothstep(0.05, 0.008, blur);
        } else {
          // Squares: a checkerboard, lines of light, or lamps under glass.
          float size = made == 2 ? 0.92 : 1.08;
          vec2 at = onFloor / size + 0.5;
          vec2 gap = min(fract(at), 1.0 - fract(at)) * size;
          near = min(gap.x, gap.y);
          kind = chance(floor(at));
          heart = (floor(at)) * size;
          if (made == 2) {
            // Dark and light by turns, and one even colour where they get too small to see.
            vec2 wide = fwidth(at) + 0.001;
            vec2 step2 = 2.0 * (abs(fract((at - 0.5 * wide) * 0.5) - 0.5)
              - abs(fract((at + 0.5 * wide) * 0.5) - 0.5)) / wide;
            float isLight = 0.5 - 0.5 * step2.x * step2.y;
            outgoingLight *= mix(1.0, mix(0.2, 3.0, isLight), drawn);
          } else if (made == 3) {
            // They run on into the dark of the hall.
            float far = exp(-max(0.0, out01 - 0.9) * 1.1);
            float line = smoothstep(0.014 + blur, 0.0, near) * min(1.0, 0.03 / (blur + 0.012));
            own = light * (line * 0.85 + exp(-near * 15.0) * 0.1) * far;
            outgoingLight *= 0.6;
          } else {
            // Every lamp keeps its colour for a while and then fades to the next one.
            float time = clock * 0.3 + kind * 9.0;
            float now = chance(floor(at) + floor(time) * 1.7);
            float next = chance(floor(at) + floor(time + 1.0) * 1.7);
            vec3 glow = mix(lamp(now), lamp(next), smoothstep(0.55, 1.0, fract(time)));
            vec2 off = fract(at) - 0.5;
            float glass = smoothstep(0.0, 0.05 + blur, near - 0.02);
            float there = 1.0 - smoothstep(0.96, 1.12, out01);
            own = glow * glass * (0.52 - dot(off, off) * 0.6) * there;
            outgoingLight *= mix(1.0, 0.55, there);
          }
        }
        heart += origin;
        float tile = smoothstep(0.0, 0.022 + blur, near - 0.003);
        float joint = mix(1.0, tile, drawn);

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
        float deep = made == 1 ? 0.45 : 0.05;
        outgoingLight *= (1.0 + (kind - 0.5) * 0.12 * drawn) * (1.0 - deep + deep * joint);
        outgoingLight += seen * sheen * (0.92 + 0.08 * joint) + own * level;

        // Every tile lights up as a whole.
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
    /** Lays one of the theme's choices, in the colours that the theme has now. */
    setKind(name) {
      const { made, polish, haze } = KINDS[name] || KINDS.polished;
      uniforms.made.value = made;
      uniforms.polish.value = polish;
      uniforms.haze.value = haze;
      material.color.copy(palette.raised).lerp(palette.void, 0.5);
      if (name === 'wood') material.color.lerp(OAK, 0.82);
    },
    /** How bright its own lights are: 1 as they should be, 0 off. */
    setLevel(level) {
      uniforms.level.value = level;
    },
    wave(x, z, color, { power = 1, speed = 9, life = 1.6 } = {}) {
      if (!isOn('ripples')) return;
      const wave = waves[next];
      next = (next + 1) % WAVES;
      wave.at.set(x, z, 0, 0);
      wave.tint.copy(color);
      Object.assign(wave, { age: 0, power: softly(power), speed, life });
    },
    calm() {
      waves.forEach((wave) => {
        wave.age = 99;
        wave.at.w = 0;
      });
    },
    update(delta) {
      uniforms.clock.value += delta;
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
