import * as THREE from 'three';
import { createBackdrop } from './backdrop.js';
import { createBeams } from './beams.js';
import { createConfetti, createLightning, createSparks } from './effects.js';
import { createFloor } from './floor.js';
import { createPicture } from './picture.js';

/**
 * The empty arena every 3D screen is built in: camera, light, curtain, polished
 * floor and the big moments, all recoloured with the theme.
 */

/** Soft boxes in a dark room: what the polished things on the set mirror. */
function studioLight(renderer, track) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x07070c);
  const shape = new THREE.PlaneGeometry(1, 1);
  const boxes = [
    // width, height, brightness, place
    [9, 3.2, 9, [0, 9, 4]],
    [1.6, 8, 7, [-10, 3, 3]],
    [1.6, 8, 7, [10, 3, 3]],
    [7, 1.2, 3.2, [0, 2.5, 11]],
    [12, 2, 2.2, [0, 6, -10]],
  ];
  const materials = boxes.map(([width, height, power, place]) => {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.color.setScalar(power);
    const box = new THREE.Mesh(shape, material);
    box.scale.set(width, height, 1);
    box.position.set(...place);
    box.lookAt(0, 1, 0);
    room.add(box);
    return material;
  });
  const maker = new THREE.PMREMGenerator(renderer);
  const environment = track(maker.fromScene(room, 0.03));
  maker.dispose();
  shape.dispose();
  materials.forEach((material) => material.dispose());
  return environment.texture;
}

export function createArena(canvas, { compact = false, still = false, groundAt = () => 0.02 }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const disposables = [];
  const track = (item) => {
    disposables.push(item);
    return item;
  };
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.008);
  scene.environment = studioLight(renderer, track);
  scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 140);

  const palette = {};
  for (const key of ['void', 'panel', 'raised', 'text', 'primary', 'secondary', 'warn', 'success'])
    palette[key] = new THREE.Color();

  /* ---- Materials the sets share ---- */
  const standard = (options) => track(new THREE.MeshStandardMaterial(options));
  const mats = {
    body: standard({ metalness: 0.4, roughness: 0.3 }),
    stage: standard({ metalness: 0.5, roughness: 0.34 }),
    trim: standard({ metalness: 1, roughness: 0.2 }),
    dark: standard({ color: 0x08080d, metalness: 0.7, roughness: 0.32 }),
    // Lines of light. Brighter than white, so that they glow.
    strip: track(new THREE.MeshBasicMaterial()),
  };

  function mesh(geometry, material, parent = scene, position = [0, 0, 0], shadow = true) {
    const item = new THREE.Mesh(track(geometry), material);
    item.position.set(...position);
    item.castShadow = shadow;
    item.receiveShadow = shadow;
    parent.add(item);
    return item;
  }

  function canvasTexture(width, height) {
    const surface = document.createElement('canvas');
    surface.width = width;
    surface.height = height;
    const texture = track(new THREE.CanvasTexture(surface));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { ctx: surface.getContext('2d'), width, height, texture };
  }

  /* ---- Light ---- */
  const fill = new THREE.HemisphereLight(0xffffff, 0x000000, 0.55);
  const key = new THREE.SpotLight(0xffffff, 520, 60, 0.5, 0.8, 1.7);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(compact ? 512 : 1536);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 6;
  // From behind, one on each side, so that everyone stands out from the curtain.
  const rimA = new THREE.DirectionalLight(0xffffff, 1.5);
  rimA.position.set(-9, 7, -9);
  const rimB = new THREE.DirectionalLight(0xffffff, 1.5);
  rimB.position.set(9, 7, -9);
  scene.add(fill, key, key.target, rimA, rimB);

  /* ---- The parts ---- */
  const floor = createFloor({ renderer, scene, camera, track });
  const backdrop = createBackdrop({ track, palette, mesh, scene });
  const beams = createBeams({ scene, track, palette, mats, still });
  const confetti = createConfetti({ scene, track, palette, compact, groundAt });
  const sparks = createSparks({ scene, track, palette, compact });
  const lightning = createLightning({ scene, track, palette });
  const picture = createPicture(renderer, scene, camera);

  /* ---- Size and quality ---- */
  const size = { width: 1, height: 1 };
  let quality = compact ? 1 : 2;

  function applyQuality() {
    const ratio = Math.min(window.devicePixelRatio || 1, [0.8, 1.1, 1.5][quality]);
    renderer.setPixelRatio(ratio);
    renderer.setSize(size.width, size.height, false);
    const { width, height } = canvas;
    picture.setSize(width, height, { glow: quality > 0, samples: quality > 0 ? 4 : 2 });
    const part = [0, 0.3, 0.42][quality];
    floor.setQuality(width * part, height * part, quality > 0 ? 1 : 0);
  }

  function resize(width, height) {
    size.width = Math.max(1, width);
    size.height = Math.max(1, height);
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    applyQuality();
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

  /* ---- The big moments ---- */
  const from = new THREE.Vector3();
  const seen = new THREE.Vector3();
  const ripple = { age: 9, x: 0.5, y: 0.5 };
  let shake = 0;
  let clock = 0;

  /** Lightning into `point`: the whole set answers it. */
  function strike(point, color = palette.secondary) {
    from.set(point.x * 0.7 + 0.8, 12.5, point.z - 1.5);
    lightning.strike(from, point, color);
    floor.wave(point.x, point.z, color, { power: 1.25, speed: 10, life: 1.7 });
    sparks.light(point.x, point.y, point.z, { seconds: 0.14, speed: 6.4, wide: 0.75, life: 0.9 });
    seen.copy(point).project(camera);
    Object.assign(ripple, { age: 0, x: seen.x * 0.5 + 0.5, y: seen.y * 0.5 + 0.5 });
    backdrop.uniforms.flashColor.value.copy(color).lerp(palette.text, 0.35);
    shake = 1;
  }

  function update(delta, glow) {
    clock += delta;
    confetti.clock.value += delta;
    sparks.clock.value += delta;
    sparks.rest();
    floor.update(delta);
    lightning.update(delta, glow);
    backdrop.uniforms.flash.value = lightning.level();
    ripple.age += delta;
    const left = Math.max(0, 1 - ripple.age / 0.6);
    picture.ripple.set(ripple.x, ripple.y, ripple.age * 1.5, 0.022 * left * left);
    shake *= Math.exp(-delta * 5.5);
  }

  const rest = new THREE.Vector3();
  function draw() {
    rest.copy(camera.position);
    if (shake > 0.01) {
      camera.position.x += Math.sin(clock * 61) * shake * 0.05;
      camera.position.y += Math.sin(clock * 53 + 1) * shake * 0.06;
    }
    floor.drawMirror();
    picture.draw();
    camera.position.copy(rest);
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
    mats.body.color.copy(palette.raised).lerp(palette.void, 0.35);
    mats.stage.color.copy(palette.raised).lerp(palette.void, 0.45);
    mats.trim.color.copy(palette.primary);
    mats.strip.color.copy(palette.primary).multiplyScalar(1.7);
    floor.material.color.copy(palette.raised).lerp(palette.void, 0.5);
    key.color.copy(palette.text).lerp(palette.primary, 0.1);
    fill.color.copy(palette.text).lerp(palette.raised, 0.45);
    fill.groundColor.copy(palette.raised);
    rimA.color.copy(palette.raised).lerp(palette.text, 0.45);
    rimB.color.copy(palette.primary).lerp(palette.text, 0.35);
  }

  return {
    renderer,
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
    fill,
    key,
    rimA,
    rimB,
    floor,
    backdrop,
    beams,
    confetti,
    sparks,
    lightning,
    strike,
    update,
    draw,
    setColors,
    resize,
    watchSpeed,
    dispose() {
      disposables.forEach((item) => item.dispose?.());
      picture.dispose();
      renderer.dispose();
    },
  };
}
