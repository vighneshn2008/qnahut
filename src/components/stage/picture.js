import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * Takes the finished picture of the scene, like a camera would: bright lights glow
 * and the corners fall off a little. Nothing here may bend the picture, because the
 * page writes on it. It is one small chain of passes, so that it stays fast on a laptop.
 */

const LEVELS = 5;

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const pass = (uniforms, fragmentShader, options) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    ...options,
  });

export function createPicture(renderer, scene, camera) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const levels = Array.from(
    { length: LEVELS },
    () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }),
  );
  const texel = () => ({ value: new THREE.Vector2() });

  // Keeps only what is brighter than white, and no single pixel may flicker.
  const pick = pass(
    { map: { value: target.texture }, texel: texel() },
    `
      uniform sampler2D map;
      uniform vec2 texel;
      varying vec2 vUv;
      vec4 bright(vec2 offset) {
        vec3 c = min(texture2D(map, vUv + offset * texel).rgb, vec3(16.0));
        float most = max(c.r, max(c.g, c.b));
        // One broken pixel would spread over the whole glow.
        if (!(most >= 0.0)) return vec4(0.0, 0.0, 0.0, 0.5);
        float knee = clamp(most - 0.95, 0.0, 0.7);
        float over = max(knee * knee / 1.4, most - 1.3);
        float weight = 1.0 / (1.0 + most);
        return vec4(c * over / max(most, 0.0001), 1.0) * weight;
      }
      void main() {
        vec4 sum = bright(vec2(-1.0, -1.0)) + bright(vec2(1.0, -1.0));
        sum += bright(vec2(-1.0, 1.0)) + bright(vec2(1.0, 1.0));
        gl_FragColor = vec4(sum.rgb / sum.a, 1.0);
      }`,
  );
  const shrink = pass(
    { map: { value: null }, texel: texel() },
    `
      uniform sampler2D map;
      uniform vec2 texel;
      varying vec2 vUv;
      void main() {
        vec3 sum = texture2D(map, vUv).rgb * 4.0;
        sum += texture2D(map, vUv + texel * vec2(-1.0, -1.0)).rgb;
        sum += texture2D(map, vUv + texel * vec2(1.0, -1.0)).rgb;
        sum += texture2D(map, vUv + texel * vec2(-1.0, 1.0)).rgb;
        sum += texture2D(map, vUv + texel * vec2(1.0, 1.0)).rgb;
        gl_FragColor = vec4(sum / 8.0, 1.0);
      }`,
  );
  const spread = pass(
    { map: { value: null }, texel: texel(), amount: { value: 1 } },
    `
      uniform sampler2D map;
      uniform vec2 texel;
      uniform float amount;
      varying vec2 vUv;
      void main() {
        vec2 h = texel * 0.5;
        vec3 sum = texture2D(map, vUv + vec2(-h.x * 2.0, 0.0)).rgb;
        sum += texture2D(map, vUv + vec2(h.x * 2.0, 0.0)).rgb;
        sum += texture2D(map, vUv + vec2(0.0, -h.y * 2.0)).rgb;
        sum += texture2D(map, vUv + vec2(0.0, h.y * 2.0)).rgb;
        sum += texture2D(map, vUv + vec2(-h.x, h.y)).rgb * 2.0;
        sum += texture2D(map, vUv + vec2(h.x, h.y)).rgb * 2.0;
        sum += texture2D(map, vUv + vec2(-h.x, -h.y)).rgb * 2.0;
        sum += texture2D(map, vUv + vec2(h.x, -h.y)).rgb * 2.0;
        gl_FragColor = vec4(sum / 12.0 * amount, 1.0);
      }`,
    { blending: THREE.AdditiveBlending, transparent: true },
  );
  const finish = pass(
    {
      map: { value: target.texture },
      glow: { value: levels[0].texture },
      glowAmount: { value: 0.5 },
      vignette: { value: 0.55 },
      // 1 is the picture, 0 is black.
      bright: { value: 1 },
    },
    `
      uniform sampler2D map;
      uniform sampler2D glow;
      uniform float glowAmount;
      uniform float vignette;
      uniform float bright;
      varying vec2 vUv;
      void main() {
        vec3 color = texture2D(map, vUv).rgb + texture2D(glow, vUv).rgb * glowAmount;
        vec2 corner = vUv - 0.5;
        color *= 1.0 - vignette * smoothstep(0.16, 0.62, dot(corner, corner) * 1.25);
        gl_FragColor = vec4(color * bright, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // A little noise keeps the dark gradients free of banding.
        float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor.rgb += (grain - 0.5) / 200.0;
      }`,
    { toneMapped: true },
  );
  const quad = new FullScreenQuad(pick);

  function run(material, output) {
    quad.material = material;
    renderer.setRenderTarget(output);
    quad.render(renderer);
  }

  function addGlow() {
    run(pick, levels[0]);
    for (let i = 1; i < LEVELS; i += 1) {
      shrink.uniforms.map.value = levels[i - 1].texture;
      shrink.uniforms.texel.value.set(1 / levels[i - 1].width, 1 / levels[i - 1].height);
      run(shrink, levels[i]);
    }
    renderer.autoClear = false;
    for (let i = LEVELS - 1; i > 0; i -= 1) {
      spread.uniforms.map.value = levels[i].texture;
      spread.uniforms.texel.value.set(1 / levels[i].width, 1 / levels[i].height);
      run(spread, levels[i - 1]);
    }
    renderer.autoClear = true;
  }

  let hasGlow = true;
  let isGone = false;
  let strength = 1;
  function setAmount() {
    finish.uniforms.glowAmount.value = hasGlow ? 0.5 * strength : 0;
  }

  return {
    bright: finish.uniforms.bright,
    /** How far light spreads around whatever shines: 1 is usual, and 0 not at all. */
    setGlow(next) {
      strength = next;
      setAmount();
    },
    /** `glow` and `samples` are what a slow device goes without. */
    setSize(width, height, { glow, samples }) {
      hasGlow = glow;
      if (target.samples !== samples) {
        target.samples = samples;
        target.dispose();
      }
      target.setSize(width, height);
      levels.forEach((level, i) => {
        const part = 4 * 2 ** i;
        level.setSize(Math.max(2, Math.ceil(width / part)), Math.max(2, Math.ceil(height / part)));
      });
      pick.uniforms.texel.value.set(1 / width, 1 / height);
      setAmount();
    },
    /** Builds what the graphics chip needs to draw `part` of the scene, in the background. */
    build(part) {
      renderer.setRenderTarget(target);
      const waiting = renderer.compile(part, camera, scene);
      renderer.setRenderTarget(null);
      // Like compileAsync, which fails when the stage goes away before everything is built.
      return new Promise((resolve) => {
        const look = () => {
          if (isGone) return;
          waiting.forEach((material) => {
            const { currentProgram } = renderer.properties.get(material);
            if (!currentProgram || currentProgram.isReady()) waiting.delete(material);
          });
          if (waiting.size === 0) resolve();
          else window.setTimeout(look, 10);
        };
        look();
      });
    },
    draw() {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      if (hasGlow && strength > 0) addGlow();
      run(finish, null);
    },
    dispose() {
      isGone = true;
      target.dispose();
      levels.forEach((level) => level.dispose());
      [pick, shrink, spread, finish].forEach((material) => material.dispose());
      quad.dispose();
    },
  };
}
