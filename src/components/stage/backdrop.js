import * as THREE from 'three';

/**
 * What hangs behind the stage: a velvet curtain lit from the front and from
 * the floor, or the theme's own picture.
 */
export function createBackdrop({ track, palette, mesh, scene }) {
  const uniforms = {
    level: { value: 1 },
    base: { value: palette.void },
    cloth: { value: palette.raised },
    light: { value: palette.primary },
    // A flash of lightning over the whole wall.
    flash: { value: 0 },
    flashColor: { value: new THREE.Color() },
    pool: { value: new THREE.Vector3(0, 4.6, 1) },
    picture: { value: null },
    pictureSize: { value: new THREE.Vector2(1, 1) },
    hung: { value: 0 },
    // Where the words end, up from the bottom of the screen. 1: there are none.
    wordsFrom: { value: 1 },
  };
  const material = track(
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec3 vPos;
        varying vec4 vScreen;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vPos = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
          vScreen = gl_Position;
        }`,
      fragmentShader: `
        uniform float level, hung, wordsFrom, flash;
        uniform vec3 base, cloth, light, flashColor, pool;
        uniform sampler2D picture;
        uniform vec2 pictureSize;
        varying vec3 vPos;
        varying vec4 vScreen;

        // Heavy, uneven pleats: how far the cloth comes forward.
        float pleat(float x, float y) {
          float w = x + sin(y * 0.2 + x * 0.55) * 0.14;
          return sin(w * 2.1 + sin(w * 0.47) * 1.9) + 0.28 * sin(w * 5.3 + sin(w * 0.9) * 1.1);
        }

        void main() {
          vec3 color;
          if (hung > 0.5) {
            // The theme's picture stands on the floor and mirrors past its edges.
            vec2 at = vec2(vPos.x, vPos.y) / pictureSize + vec2(0.5, 0.0);
            color = texture2D(picture, at).rgb * (0.3 + 0.7 * level);
            // Darker behind the words, so they read well over any picture.
            float up = vScreen.y / vScreen.w * 0.5 + 0.5;
            color = mix(color, base, 0.93 * smoothstep(wordsFrom, wordsFrom + 0.25, up));
          } else {
            float fold = pleat(vPos.x, vPos.y);
            float slope = (pleat(vPos.x + 0.03, vPos.y) - fold) / 0.03;
            vec3 n = normalize(vec3(-slope * 0.36, 0.0, 1.0));
            // The big soft light behind the stage, shining from its middle outwards.
            vec2 p = (vPos.xy - pool.xy) / (vec2(9.5, 6.4) * pool.z);
            float round01 = exp(-dot(p, p) * 1.15);
            vec3 from = normalize(vec3(pool.x - vPos.x, 1.5, 6.0));
            float front = pow(max(dot(n, from), 0.0), 1.6) * smoothstep(-1.5, 0.9, fold);
            // A row of lights along the foot of the curtain, melting into one glow.
            float foot = exp(-vPos.y * 0.42) * exp(-abs(vPos.x) * 0.045);
            float sheen = pow(1.0 - n.z, 1.5);
            color = base * 0.55;
            color += cloth * front * (0.05 + round01 * 0.78) * level;
            color += cloth * foot * (0.35 + 0.65 * front) * 0.7 * level;
            color += mix(cloth, light, 0.35) * sheen * (round01 * 0.35 + foot * 0.25) * level;
          }
          color += flashColor * flash * (0.25 + exp(-abs(vPos.x - pool.x) * 0.12)) * 0.5;
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  const wall = mesh(new THREE.PlaneGeometry(130, 90), material, scene, [0, 45, -9]);
  wall.castShadow = false;
  wall.receiveShadow = false;

  let hanging = '';
  return {
    uniforms,
    /** Hangs a picture in place of the curtain, or brings the curtain back. */
    hang(src, onReady = () => {}) {
      const wanted = src || '';
      if (wanted === hanging) return;
      hanging = wanted;
      uniforms.hung.value = 0;
      onReady();
      if (!wanted) return;
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => {
        if (hanging !== wanted) return;
        const texture = track(new THREE.Texture(image));
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
        texture.needsUpdate = true;
        uniforms.picture.value?.dispose();
        uniforms.picture.value = texture;
        const tall = 19;
        uniforms.pictureSize.value.set((tall * image.width) / image.height || tall, tall);
        uniforms.hung.value = 1;
        onReady();
      };
      image.src = wanted;
    },
  };
}
