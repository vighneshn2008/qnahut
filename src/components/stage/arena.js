import * as THREE from 'three';
import { createBackdrop } from './backdrop.js';
import { createBeams } from './beams.js';
import { createConfetti, createLightning, createSparks } from './effects.js';
import { APART, createFloor, NOT_MIRRORED } from './floor.js';
import { createPicture } from './picture.js';
import { emberOf } from '../../utils/colour.js';
import { energyOf, glowOf, lampColour, paperColours } from '../../utils/theme.js';
import { createBurst, createFireworks, createFlames } from './pyro.js';

/**
 * The empty arena every 3D screen is built in: camera, light, curtain, floor and
 * the big moments, all as the theme wants them.
 */

// When the power fails: dark at once, one flicker, and slowly back. [second, how light]
const POWER_CUT = [
  [0, 0.1],
  [0.13, 0.1],
  [0.18, 0.85],
  [0.26, 0.18],
  [0.38, 0.18],
  [1.15, 1],
];

function lightAfter(seconds) {
  const next = POWER_CUT.findIndex(([at]) => at > seconds);
  if (next < 0) return 1;
  const [from, to] = [POWER_CUT[Math.max(0, next - 1)], POWER_CUT[next]];
  return from[1] + ((to[1] - from[1]) * (seconds - from[0])) / Math.max(0.001, to[0] - from[0]);
}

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
    // Without a graphics chip this would take seconds a frame. The pages have a plain
    // version for that.
    failIfMajorPerformanceCaveat: true,
  });
  // Asking for errors would make the page wait for the graphics chip.
  renderer.debug.checkShaderErrors = Boolean(import.meta.env?.DEV);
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

  // What the theme lets go off, such as isOn('fire'): everything, unless it says no.
  let choices = {};
  const isOn = (effect) => choices[effect] !== false;
  // How much of it, by the theme's kind of movement: 1 is all of it, 'wild' is even more.
  let energy = 1;
  const sizeOf = (size) => size * energy ** 0.45;
  // Light gets softer when there is less of it, and never brighter than usual.
  const softly = (light) => light * Math.min(1, energy);

  const palette = {};
  const names = 'void panel raised text primary secondary warn success ember';
  for (const name of names.split(' ')) palette[name] = new THREE.Color();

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
  const key = new THREE.SpotLight(0xffffff, 430, 60, 0.5, 0.8, 1.7);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(compact ? 512 : 1536);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 6;
  // From behind, one on each side, so that everyone stands out from the curtain.
  const rimA = new THREE.DirectionalLight(0xffffff, 1.1);
  rimA.position.set(-9, 7, -9);
  const rimB = new THREE.DirectionalLight(0xffffff, 1.1);
  rimB.position.set(9, 7, -9);
  scene.add(fill, key, key.target, rimA, rimB);

  /* ---- The parts ---- */
  const floor = createFloor({ renderer, scene, camera, track, palette, isOn, softly });
  const backdrop = createBackdrop({ track, palette, mesh, scene });
  const beams = createBeams({ scene, track, palette, mats, still });
  backdrop.uniforms.lamp.value = beams.lamp;
  const confetti = createConfetti({
    scene,
    track,
    palette,
    compact,
    groundAt,
    isOn,
    energy: () => energy,
  });
  const sparks = createSparks({ scene, track, palette, compact, isOn, sizeOf });
  const lightning = createLightning({ scene, track, palette, compact, isOn, softly });
  const flames = createFlames({ scene, track, palette, compact, isOn, sizeOf });
  const burst = createBurst({ scene, track, palette, isOn, softly });
  // Every rocket that opens lights up the wall behind it.
  const fireworks = createFireworks({
    scene,
    track,
    palette,
    compact,
    isOn,
    sizeOf,
    onBang: () => flashWall(),
  });
  const picture = createPicture(renderer, scene, camera);
  // The lights shine in both scenes.
  scene.traverse((item) => item.isLight && item.layers.enable(APART));

  /** Turns the room down, from 0, all lit, to 1, when little more than the spotlight is left. */
  function dim(amount) {
    scene.environmentIntensity = 0.5 * (1 - 0.7 * amount);
    fill.intensity = 0.55 * (1 - 0.7 * amount);
    backdrop.uniforms.level.value = 1 - 0.4 * amount;
    floor.setLevel(1 - 0.6 * amount);
  }

  /** Shows the scene on the layer APART instead of the stage, or the stage again. */
  let isApart = false;
  function showApart(next) {
    isApart = next;
    camera.layers.set(next ? APART : 0);
    if (!next) camera.layers.enable(NOT_MIRRORED);
  }

  /** Readies everything in both scenes for its first drawing: a little for every step. */
  function* prepare() {
    const waits = [];
    for (const part of [...scene.children]) {
      waits.push(picture.build(part));
      yield;
    }
    let isBuilt = false;
    Promise.all(waits)
      .catch(() => {})
      .then(() => (isBuilt = true));
    while (!isBuilt) yield;
    for (const program of [...renderer.info.programs]) {
      program.getUniforms();
      yield;
    }
    for (const item of disposables) {
      if (!item.isTexture || !item.image) continue;
      renderer.initTexture(item);
      yield;
    }
  }

  /* ---- Coming up from black ---- */
  let bright = 1;
  const fade = { left: 0, seconds: 1 };
  function fadeIn(seconds = 0.8) {
    if (still) return;
    Object.assign(fade, { left: seconds, seconds });
  }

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
  let hiccups = 0;
  function watchSpeed(raw) {
    // One very long frame is a hiccup, such as a new video. Several in a row are not.
    hiccups = raw > 0.25 ? hiccups + 1 : 0;
    if (hiccups === 1 || hiccups === 2) return;
    slowTime += raw;
    sampled += 1;
    // A clearly struggling device doesn't wait for the full sample.
    const isStruggling = slowTime / sampled > 0.045 && (sampled >= 14 || slowTime > 1.5);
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
  let shake = 0;
  let clock = 0;
  let blast = 0;
  let cutAge = 9;

  /** The wall behind the stage lights up for a moment. */
  function flashWall(power = 1) {
    if (!isOn('flashes')) return;
    backdrop.uniforms.flashColor.value.copy(palette.text);
    blast = Math.max(blast, softly(power));
  }

  /** Jolts the camera, as something heavy lands. 1 is as hard as the lightning. */
  function jolt(power) {
    if (isOn('shake')) shake = Math.max(shake, power * energy);
  }

  /** Lightning into `point`: the whole set answers it. */
  function strike(point, color = palette.primary) {
    from.set(point.x * 0.7 + 0.8, 12.5, point.z - 1.5);
    lightning.strike(from, point, color);
    floor.wave(point.x, point.z, color, { power: 0.8, speed: 10, life: 1.7 });
    sparks.light(point.x, point.y, point.z, { seconds: 0.14, speed: 6.4, wide: 0.75, life: 0.9 });
    if (isOn('lightning')) flashWall();
    jolt(1);
  }

  /** One more bolt at this place on the set, beside a strike. */
  function bolt(x, y, z, { wait = 0, power = 0.8, color = palette.primary } = {}) {
    lightning.strike(from.set(x * 1.3, 12.5, z - 1), seen.set(x, y, z), color, { wait, power });
  }

  function update(delta, glow) {
    clock += delta;
    fade.left = Math.max(0, fade.left - delta);
    cutAge += delta;
    picture.bright.value = bright * (1 - fade.left / fade.seconds) ** 2 * lightAfter(cutAge);
    confetti.clock.value += delta;
    sparks.clock.value += delta;
    backdrop.uniforms.clock.value += sizeOf(delta);
    sparks.rest();
    floor.update(delta);
    lightning.update(delta, glow);
    flames.update(delta);
    fireworks.update(delta);
    burst.update(delta);
    blast *= Math.exp(-delta * 6);
    backdrop.uniforms.flash.value = lightning.level() + blast * 0.3;
    backdrop.uniforms.lit.value = beams.wash();
    shake *= Math.exp(-delta * 5.5);
  }

  /** Puts out everything that is still burning or flying, for a new scene. */
  function clear() {
    for (const effect of [confetti, sparks, lightning, flames, fireworks, burst]) effect.clear();
    floor.calm();
  }

  const rest = new THREE.Vector3();
  function draw() {
    rest.copy(camera.position);
    if (shake > 0.01) {
      camera.position.x += Math.sin(clock * 61) * shake * 0.05;
      camera.position.y += Math.sin(clock * 53 + 1) * shake * 0.06;
    }
    if (!isApart) floor.drawMirror();
    picture.draw();
    camera.position.copy(rest);
  }

  // The computer may take the graphics chip away for a moment, for example to sleep.
  // Everything is sent to it again by itself, but the room light has to be made anew.
  const onRestored = () => {
    scene.environment = studioLight(renderer, track);
    applyQuality();
  };
  canvas.addEventListener('webglcontextrestored', onRestored);

  /* ---- Theme ---- */
  const css = (name) => `#${palette[name].getHexString()}`;

  /** The theme's colours, and what it chose for the set (see defaultTheme.js). */
  function setTheme(next, effects = {}) {
    choices = effects;
    energy = energyOf(effects) || 1;
    picture.setGlow(glowOf(effects));
    if (!isOn('confetti')) confetti.clear();
    confetti.setColors(paperColours(next, effects));
    backdrop.setKind(effects.background);
    beams.setColor(lampColour(next, effects.lights));
    palette.void.set(next.bgVoid);
    palette.panel.set(next.bgPanel);
    palette.raised.set(next.bgRaised);
    palette.text.set(next.textPrimary);
    palette.primary.set(next.accentPrimary);
    palette.secondary.set(next.accentSecondary);
    palette.warn.set(next.accentWarn);
    palette.success.set(next.accentSuccess);
    palette.ember.set(emberOf(next.accentPrimary));
    scene.fog.color.copy(palette.void);
    mats.body.color.copy(palette.raised).lerp(palette.void, 0.35);
    mats.stage.color.copy(palette.raised).lerp(palette.void, 0.45);
    mats.trim.color.copy(palette.primary);
    mats.strip.color.copy(palette.primary).multiplyScalar(1.7);
    floor.setKind(effects.floor);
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
    flames,
    fireworks,
    burst,
    isOn,
    /** How much goes off, by the theme's kind of movement: 1 is all of it. */
    energy: () => energy,
    strike,
    bolt,
    flashWall,
    /** The power fails for a moment, but never twice in a row: that would flicker. */
    cutPower() {
      if (isOn('flashes') && cutAge > 1.6) cutAge = 0;
    },
    clear,
    shake: jolt,
    dim,
    fadeIn,
    /** How bright the whole picture is: 1 as it should be, 0 black. */
    setBright(level) {
      bright = level;
    },
    showApart,
    build: picture.build,
    prepare,
    update,
    draw,
    setTheme,
    resize,
    watchSpeed,
    dispose() {
      canvas.removeEventListener('webglcontextrestored', onRestored);
      disposables.forEach((item) => item.dispose?.());
      picture.dispose();
      renderer.dispose();
    },
  };
}
