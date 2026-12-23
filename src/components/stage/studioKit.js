import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * The empty studio every 3D screen is built in: renderer, curtain, polished
 * floor, lights, spotlights and confetti, recoloured with the theme.
 */
export function createStudioKit(
  canvas,
  // A higher beamTail ends the visible beams sooner, clear of close-up faces.
  { compact = false, still = false, beamTail = 0.8, groundAt = () => 0.02 },
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.012);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 140);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;
  pmrem.dispose();

  const disposables = [environment];
  const track = (item) => {
    disposables.push(item);
    return item;
  };
  const palette = {};
  for (const key of ['void', 'panel', 'raised', 'text', 'primary', 'secondary', 'warn', 'success'])
    palette[key] = new THREE.Color();

  /* ---- Materials shared across the sets, recoloured with the theme ---- */
  const standard = (options) => track(new THREE.MeshStandardMaterial(options));
  const mats = {
    body: standard({ metalness: 0.55, roughness: 0.32 }),
    stage: standard({ metalness: 0.35, roughness: 0.38 }),
    trim: standard({ metalness: 1, roughness: 0.22 }),
    strip: track(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    dark: standard({ color: 0x0a0a10, metalness: 0.6, roughness: 0.35 }),
  };

  function mesh(geometry, material, parent, position = [0, 0, 0]) {
    const item = new THREE.Mesh(track(geometry), material);
    item.position.set(...position);
    item.castShadow = true;
    item.receiveShadow = true;
    parent.add(item);
    return item;
  }

  function canvasTexture(width, height) {
    const surface = document.createElement('canvas');
    surface.width = width;
    surface.height = height;
    const texture = track(new THREE.CanvasTexture(surface));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { ctx: surface.getContext('2d'), width, height, texture };
  }

  /* ---- Floor: a dimmed mirror, so the sets stand on polished stage ---- */
  const mirror = new Reflector(track(new THREE.PlaneGeometry(120, 60)), {
    textureWidth: compact ? 256 : 768,
    textureHeight: compact ? 256 : 768,
    color: 0x9a9aa8,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, 0, 18);
  scene.add(mirror);
  const floorMaterial = standard({
    transparent: true,
    opacity: 0.8,
    metalness: 0.1,
    roughness: 0.62,
  });
  const floor = mesh(new THREE.PlaneGeometry(120, 60), floorMaterial, scene, [0, 0.006, 18]);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;

  /* ---- Back wall: a stage curtain with a soft pool of light behind the board ---- */
  const wallMaterial = track(
    new THREE.ShaderMaterial({
      uniforms: {
        level: { value: 1 },
        base: { value: palette.void },
        glow: { value: palette.raised },
        picture: { value: null },
        pictureSize: { value: new THREE.Vector2(1, 1) },
        hung: { value: 0 },
        // Where the words end, up from the bottom of the screen. 1: there are none.
        wordsFrom: { value: 1 },
      },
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
        uniform float level, hung, wordsFrom;
        uniform vec3 base, glow;
        uniform sampler2D picture;
        uniform vec2 pictureSize;
        varying vec3 vPos;
        varying vec4 vScreen;
        void main() {
          vec2 p = (vPos.xy - vec2(0.0, 5.0)) / vec2(11.0, 6.0);
          float pool = (0.12 + exp(-dot(p, p))) * level;
          // Wide, uneven folds that deepen towards the floor.
          float x = vPos.x + sin(vPos.y * 0.22 + vPos.x * 0.6) * 0.12;
          float fold = 0.5 + 0.5 * sin(x * 3.4 + sin(x * 0.83) * 1.3);
          fold = mix(0.62, 1.22, fold * fold * (3.0 - 2.0 * fold));
          // A little noise keeps the gradient free of banding.
          float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          vec3 cloth = base * 0.75 + glow * pool * fold * 0.68;
          if (hung > 0.5) {
            // The theme's picture stands on the floor and mirrors past its edges.
            vec2 at = vec2(vPos.x, vPos.y) / pictureSize + vec2(0.5, 0.0);
            cloth = texture2D(picture, at).rgb * (0.3 + 0.7 * level);
            // Darker behind the words, so they read well over any picture.
            float up = vScreen.y / vScreen.w * 0.5 + 0.5;
            cloth = mix(cloth, base, 0.93 * smoothstep(wordsFrom, wordsFrom + 0.25, up));
          }
          gl_FragColor = vec4(cloth + (grain - 0.5) / 255.0, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  const wall = mesh(new THREE.PlaneGeometry(120, 90), wallMaterial, scene, [0, 45, -9]);
  wall.castShadow = false;
  wall.receiveShadow = false;

  let hanging = '';
  /** Hangs a picture in place of the curtain, or brings the curtain back. */
  function setBackdrop(src, onReady = () => {}) {
    const wanted = src || '';
    if (wanted === hanging) return;
    hanging = wanted;
    const { uniforms } = wallMaterial;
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
  }

  /* ---- Light ---- */
  const key = new THREE.SpotLight(0xffffff, 460, 50, 0.52, 0.65, 1.7);
  key.castShadow = true;
  key.shadow.mapSize.set(compact ? 512 : 1024, compact ? 512 : 1024);
  key.shadow.bias = -0.0006;
  key.shadow.radius = 5;
  scene.add(key, key.target);
  const rimA = new THREE.PointLight(0xffffff, 90, 22, 1.8);
  const rimB = new THREE.PointLight(0xffffff, 90, 22, 1.8);
  scene.add(rimA, rimB);

  /* ---- Three spotlights overhead: dark until a team is right, then they swing to it ---- */
  const beamShape = track(new THREE.ConeGeometry(1, 1, 48, 1, true).translate(0, -0.5, 0));
  const lampShape = track(new THREE.CylinderGeometry(0.24, 0.36, 0.8, 32));
  const lensShape = track(new THREE.CircleGeometry(0.32, 32).rotateX(Math.PI / 2));
  const rodShape = track(new THREE.CylinderGeometry(0.03, 0.03, 4, 8).translate(0, 2, 0));
  const spots = [-4.7, 0, 4.7].map((x) => {
    const beam = track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          color: { value: palette.text },
          level: { value: 0 },
          tail: { value: beamTail },
        },
        vertexShader: `
          varying float vDown; varying vec3 vFacing; varying vec3 vView;
          void main() {
            vDown = -position.y;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vFacing = normalize(normalMatrix * normal);
            vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform vec3 color; uniform float level; uniform float tail;
          varying float vDown; varying vec3 vFacing; varying vec3 vView;
          void main() {
            float edge = clamp(abs(dot(normalize(vFacing), normalize(vView))), 0.0, 1.0);
            float fade = clamp(1.0 - vDown * tail, 0.0, 1.0) * smoothstep(0.02, 0.09, vDown);
            gl_FragColor = vec4(color * edge * edge * fade * level * 0.14, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    const lens = track(new THREE.MeshBasicMaterial());
    const lamp = new THREE.Group();
    lamp.position.set(x, x ? 9.5 : 10, -0.6);
    const cone = new THREE.Mesh(beamShape, beam);
    const glass = new THREE.Mesh(lensShape, lens);
    glass.position.y = -0.41;
    lamp.add(new THREE.Mesh(lampShape, mats.dark), glass, cone);
    const rod = new THREE.Mesh(rodShape, mats.dark);
    rod.position.copy(lamp.position);
    const light = new THREE.SpotLight(0xffffff, 0, 16, 0.17, 0.7, 1.7);
    light.position.copy(lamp.position);
    scene.add(lamp, rod, light, light.target);
    return { lamp, cone, beam, lens, light, aim: new THREE.Vector3(x * 0.5, 0, 4), level: 0 };
  });
  const DOWN = new THREE.Vector3(0, -1, 0);
  const heading = new THREE.Vector3();

  /** Swings the spotlights onto `x`, `z` while `on`; dark otherwise. */
  function moveSpots(delta, on, { x, z }, y = 1.7, strength = 60) {
    spots.forEach((spot, i) => {
      // They arrive a moment apart, like operators following the action.
      const ease = still ? 1 : 1 - Math.exp(-delta * (on ? 3.6 - i * 0.6 : 5));
      spot.level += ((on ? 1 : 0) - spot.level) * ease;
      if (on) heading.set(x, y, z);
      else heading.set(spot.lamp.position.x * 0.5, 0, 4);
      spot.aim.lerp(heading, ease);
      heading.copy(spot.aim).sub(spot.lamp.position);
      const reach = heading.length() + 1.6;
      spot.lamp.quaternion.setFromUnitVectors(DOWN, heading.normalize());
      spot.cone.scale.set(reach * 0.15, reach, reach * 0.15);
      spot.cone.visible = spot.level > 0.01;
      spot.beam.uniforms.level.value = spot.level;
      spot.lens.color.copy(palette.text).multiplyScalar(0.06 + spot.level * 1.5);
      spot.light.target.position.copy(spot.aim);
      spot.light.intensity = spot.level * strength;
    });
  }

  /* ---- Stage pieces ---- */
  const disc = (radius, height, y, parent, material = mats.stage) =>
    mesh(new THREE.CylinderGeometry(radius, radius + 0.06, height, 96), material, parent, [
      0,
      y + height / 2,
      0,
    ]);
  const band = (radius, thickness, y, parent) => {
    const ring = mesh(new THREE.TorusGeometry(radius, thickness, 16, 120), mats.trim, parent, [
      0,
      y,
      0,
    ]);
    ring.rotation.x = Math.PI / 2;
    return ring;
  };

  const dummy = new THREE.Object3D();

  /* ---- Confetti ---- */
  const confettiCount = compact ? 140 : 320;
  const confetti = new THREE.InstancedMesh(
    track(new THREE.PlaneGeometry(0.13, 0.2)),
    track(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5 })),
    confettiCount,
  );
  confetti.frustumCulled = false;
  confetti.visible = false;
  scene.add(confetti);
  const pieces = Array.from({ length: confettiCount }, () => ({
    at: new THREE.Vector3(),
    speed: new THREE.Vector3(),
    turn: new THREE.Vector3(),
    size: 1,
  }));
  let confettiLife = 0;

  function burst(x, y, z, power = 1) {
    const choices = [palette.primary, palette.text, palette.primary, palette.secondary];
    pieces.forEach((piece, i) => {
      const angle = Math.random() * Math.PI * 2;
      const spread = Math.sqrt(Math.random()) * 4.6 * power;
      piece.at.set(x, y, z);
      piece.speed.set(
        Math.cos(angle) * spread,
        (5.5 + Math.random() * 6.5) * power,
        Math.sin(angle) * spread,
      );
      piece.turn.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
      piece.size = 0.6 + Math.random() * 0.9;
      confetti.setColorAt(i, choices[i % choices.length]);
    });
    confetti.instanceColor.needsUpdate = true;
    confettiLife = 5.5;
    confetti.visible = true;
  }

  /* ---- Size and quality ---- */
  const size = { width: 1, height: 1 };
  let composer = null;
  let bloom = null;
  let quality = compact ? 1 : 2;

  function applyQuality() {
    const cap = [0.85, 1.15, 1.75][quality];
    const ratio = Math.min(window.devicePixelRatio || 1, cap);
    renderer.setPixelRatio(ratio);
    renderer.setSize(size.width, size.height, false);
    mirror.visible = quality > 0;
    floorMaterial.opacity = quality > 0 ? 0.8 : 1;
    if (quality === 0) {
      composer?.dispose();
      composer = null;
    } else {
      if (!composer) {
        const target = new THREE.WebGLRenderTarget(1, 1, {
          type: THREE.HalfFloatType,
          samples: 4,
        });
        composer = new EffectComposer(renderer, target);
        composer.addPass(new RenderPass(scene, camera));
        bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.5, 0.95);
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
      }
      composer.setPixelRatio(ratio);
      composer.setSize(size.width, size.height);
    }
  }

  function resize(width, height) {
    size.width = Math.max(1, width);
    size.height = Math.max(1, height);
    camera.aspect = size.width / size.height;
    applyQuality();
  }

  function moveConfetti(delta, clock) {
    if (confettiLife > 0) {
      confettiLife -= delta;
      const drag = Math.exp(-delta * 1.15);
      pieces.forEach((piece, i) => {
        piece.speed.y -= 7.2 * delta;
        piece.speed.multiplyScalar(drag);
        piece.at.addScaledVector(piece.speed, delta);
        // Pieces settle where they land and stay for the held moment.
        const ground = groundAt(piece.at.x, piece.at.z);
        if (piece.at.y <= ground) {
          piece.at.y = ground + (i % 7) * 0.001;
          piece.speed.set(0, 0, 0);
        } else {
          dummy.rotation.set(
            piece.turn.x + clock * piece.turn.x,
            piece.turn.y + clock * piece.turn.y,
            piece.turn.z,
          );
        }
        if (piece.speed.lengthSq() === 0) dummy.rotation.set(-Math.PI / 2, 0, piece.turn.z);
        dummy.position.copy(piece.at);
        dummy.scale.setScalar(piece.size);
        dummy.updateMatrix();
        confetti.setMatrixAt(i, dummy.matrix);
      });
      confetti.instanceMatrix.needsUpdate = true;
    }
  }

  function draw() {
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  /* Drops quality when frames are consistently slow. */
  let slowTime = 0;
  let sampled = 0;
  function watchSpeed(raw) {
    if (raw > 0.25) return;
    slowTime += raw;
    sampled += 1;
    // A clearly struggling device doesn't wait for the full sample.
    const isStruggling = sampled >= 14 && slowTime / sampled > 0.045;
    if (sampled < 70 && !isStruggling) return;
    if (slowTime / sampled > 0.026 && quality > 0) {
      quality -= 1;
      applyQuality();
    }
    slowTime = 0;
    sampled = 0;
  }

  /* ---- Theme ---- */
  const css = (name) => `#${palette[name].getHexString()}`;

  function setColors(next) {
    palette.void.set(next.bgVoid);
    palette.panel.set(next.bgPanel);
    palette.raised.set(next.bgRaised);
    palette.text.set(next.textPrimary);
    palette.primary.set(next.accentPrimary);
    palette.secondary.set(next.accentSecondary);
    palette.warn.set(next.accentWarn);
    palette.success.set(next.accentSuccess);
    scene.fog.color.copy(palette.void);
    mats.body.color.copy(palette.raised);
    mats.stage.color.copy(palette.raised).lerp(palette.panel, 0.4);
    mats.trim.color.copy(palette.primary);
    mats.strip.color.copy(palette.primary);
    floorMaterial.color.copy(palette.void).lerp(palette.panel, 0.35);
    rimA.color.copy(palette.primary);
    rimB.color.copy(palette.text);
  }

  return {
    scene,
    camera,
    size,
    palette,
    mats,
    css,
    track,
    standard,
    mesh,
    canvasTexture,
    disc,
    band,
    dummy,
    wallMaterial,
    setBackdrop,
    key,
    rimA,
    rimB,
    moveSpots,
    burst,
    moveConfetti,
    clearConfetti() {
      confettiLife = 0;
      confetti.visible = false;
    },
    setColors,
    resize,
    draw,
    watchSpeed,
    dispose() {
      disposables.forEach((item) => item.dispose?.());
      mirror.dispose();
      confetti.dispose();
      composer?.dispose();
      renderer.dispose();
    },
  };
}
