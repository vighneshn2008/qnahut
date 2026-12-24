import * as THREE from 'three';

/** What a theme can choose to hang behind the stage. */
const KINDS = ['curtain', 'aurora', 'none', 'rays', 'stars', 'wall'];

/**
 * What hangs behind the stage: a velvet curtain lit from the front and from
 * the floor, another of the theme's choices, or its own picture.
 */
export function createBackdrop({ track, palette, mesh, scene }) {
  const uniforms = {
    kind: { value: 0 },
    clock: { value: 0 },
    level: { value: 1 },
    base: { value: palette.void },
    cloth: { value: palette.raised },
    light: { value: palette.primary },
    white: { value: palette.text },
    // The lamps at its foot: their colour, and how bright they are.
    lamp: { value: palette.primary },
    lit: { value: 0 },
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
        uniform int kind;
        uniform float level, hung, wordsFrom, flash, clock, lit;
        uniform vec3 base, cloth, light, white, flashColor, pool, lamp;
        uniform sampler2D picture;
        uniform vec2 pictureSize;
        varying vec3 vPos;
        varying vec4 vScreen;

        // Heavy, uneven pleats: how far the cloth comes forward.
        float pleat(float x, float y) {
          float w = x + sin(y * 0.2 + x * 0.55) * 0.14;
          return sin(w * 2.1 + sin(w * 0.47) * 1.9) + 0.28 * sin(w * 5.3 + sin(w * 0.9) * 1.1);
        }

        float chance(vec2 cell) {
          return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
        }

        // Soft veils of the main colour that drift past each other.
        vec3 aurora(vec2 p, float glow) {
          vec2 q = p * 0.13;
          float t = clock * 0.09;
          float a = sin(q.x * 1.1 + t + sin(q.y * 1.7 - t * 0.8) * 1.3);
          float b = sin(q.x * 0.8 - t * 1.2 + sin(q.y * 1.2 + t) * 1.7 + 2.1);
          float c = sin(q.y * 1.5 + t * 0.9 + sin(q.x * 0.9 - t) * 1.6 + 4.0);
          vec3 color = cloth * (0.2 + 0.7 * smoothstep(-1.0, 1.0, a));
          color += cloth * 0.7 * pow(max(0.0, b * 0.5 + 0.5), 3.0);
          color = mix(color, light * 0.3, 0.55 * pow(max(0.0, c * 0.5 + 0.5), 4.0));
          return color * (0.3 + 0.9 * glow);
        }

        // Broad beams that turn slowly around the middle of the stage.
        vec3 rays(vec2 p, float glow) {
          vec2 d = p - vec2(pool.x, 1.6);
          float turn = atan(d.x, d.y) * 14.0 + clock * 0.35;
          float soft = 0.06 + 0.9 / (1.0 + length(d));
          float on = smoothstep(-soft, soft, sin(turn));
          return cloth * (0.12 + 0.62 * on) * (0.22 + 1.05 * glow) + light * 0.055 * on * glow;
        }

        // A clear night: one quiet cloud of light, and stars that twinkle.
        vec3 stars(vec2 p, float glow) {
          vec2 q = p * 0.09;
          float cloud = sin(q.x * 1.3 + sin(q.y * 2.1) * 1.4 + clock * 0.03) * 0.5 + 0.5;
          vec3 color = cloth * (0.12 + 0.6 * cloud * glow);
          for (int i = 0; i < 2; i++) {
            vec2 at = p * (i == 0 ? 1.1 : 2.3) + float(i) * 17.0;
            vec2 cell = floor(at);
            float one = chance(cell);
            vec2 spot = fract(at) - 0.5 - (vec2(chance(cell + 3.1), chance(cell + 7.7)) - 0.5) * 0.7;
            float size = i == 0 ? 0.05 : 0.045;
            float star = exp(-dot(spot, spot) / (size * size)) * step(0.62, one);
            color += white * star * (0.45 + 0.4 * sin(clock * (0.6 + one * 1.7) + one * 40.0));
          }
          return color;
        }

        // A wall of dots with waves of light running across it.
        vec3 dots(vec2 p, float glow) {
          vec2 at = p / 0.52;
          vec2 cell = floor(at);
          float r = length(fract(at) - 0.5);
          float blur = fwidth(at.x) * 0.9;
          float lamp = smoothstep(0.33 + blur, 0.33 - blur, r);
          float run = sin(cell.x * 0.3 + clock * 0.9 + sin(cell.y * 0.42 - clock * 0.6) * 1.8);
          float fall = sin(cell.y * 0.35 + clock * 0.7 + sin(cell.x * 0.21) * 2.0);
          float wave = pow(max(0.0, run * 0.5 + 0.5), 4.0) * (0.45 + 0.55 * max(0.0, fall));
          vec3 color = cloth * (0.1 + 0.24 * glow);
          color += lamp * (cloth * (0.18 + 0.5 * glow) + light * wave * (0.1 + 0.42 * glow));
          return color;
        }

        // How much the three lamps at the foot shine here.
        float shone(vec2 p) {
          if (lit < 0.01) return 0.0;
          float part = 0.0;
          for (int i = -1; i < 2; i++) {
            float off = p.x - float(i) * 5.6;
            float wide = 2.7 + p.y * 0.36;
            part += exp(-off * off / (wide * wide)) * exp(-p.y * 0.17);
          }
          return min(1.0, part) * lit;
        }

        // They turn the wall into their own colour. shade is how much light it gives back.
        vec3 washed(vec3 color, vec2 p, float shade) {
          return color + (lamp * shade * level - min(color, vec3(0.3)) * 0.95) * shone(p);
        }

        void main() {
          vec3 color;
          if (hung > 0.5) {
            // The theme's picture stands on the floor and mirrors past its edges.
            vec2 at = vec2(vPos.x, vPos.y) / pictureSize + vec2(0.5, 0.0);
            color = texture2D(picture, at).rgb * (0.3 + 0.7 * level);
            float grey = dot(color, vec3(0.3, 0.59, 0.11));
            color = mix(color, lamp * (0.03 + grey * 2.2), 0.62 * shone(vPos.xy));
            // Darker behind the words, so they read well over any picture.
            float up = vScreen.y / vScreen.w * 0.5 + 0.5;
            color = mix(color, base, 0.93 * smoothstep(wordsFrom, wordsFrom + 0.25, up));
          } else if (kind > 0) {
            vec2 p = (vPos.xy - pool.xy) / (vec2(9.5, 6.4) * pool.z);
            float glow = exp(-dot(p, p) * 1.0);
            float foot = exp(-vPos.y * 0.42) * exp(-abs(vPos.x) * 0.045);
            if (kind == 1) color = aurora(vPos.xy, glow);
            else if (kind == 2) color = cloth * glow * 0.66;
            else if (kind == 3) color = rays(vPos.xy, glow);
            else if (kind == 4) color = stars(vPos.xy, glow);
            else color = dots(vPos.xy, glow);
            color = washed(base * 0.55 + (color + cloth * foot * 0.6) * level, vPos.xy, 0.3);
            color += cloth * flash * (0.6 + 1.4 * glow);
            // Darker behind the words, unless it is a plain wall.
            float up = vScreen.y / vScreen.w * 0.5 + 0.5;
            if (kind > 2) color = mix(color, base, 0.6 * smoothstep(wordsFrom, wordsFrom + 0.3, up));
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
            float sheen = pow(max(0.0, 1.0 - n.z), 1.5);
            color = base * 0.55;
            color += cloth * front * (0.07 + round01 * 1.05) * level;
            color += cloth * foot * (0.25 + 0.75 * front) * 1.15 * level;
            color += mix(cloth, light, 0.1) * sheen * (round01 * 0.5 + foot * 0.4) * level;
            color = washed(color, vPos.xy, 0.05 + 0.6 * front);
            color += cloth * flash * (0.5 + 2.2 * front);
          }
          color += flashColor * flash * 0.035;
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
    /** Puts up one of the theme's choices. */
    setKind(name) {
      uniforms.kind.value = Math.max(0, KINDS.indexOf(name));
    },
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
