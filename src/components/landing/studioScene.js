import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createStudioKit } from '../stage/studioKit.js';
import { THEME_PRESETS } from '../../data/defaultTheme.js';
import { createQuizShow } from './quizShow.js';
import {
  captionAt,
  CAPTIONS,
  INTRO_SECONDS,
  LETTERS_AT,
  MESS_LIFTS,
  MESS_SECONDS,
  PAYOFF_AT,
  PRELUDE,
  ROUND_START,
  trialAt,
  WARM_FRAMES,
} from './story.js';

/**
 * The quiz studio behind the landing page: one live quiz show. It plays a
 * round once and holds on the winning moment; scrolling then moves the camera
 * in on the player, the board and the quiz master, all on the same set.
 */

const WORD = 'QNAHUT';

const BRAND_FONT = "'Unbounded Variable', 'Arial Black', sans-serif";

// One stop per section. `shift` moves the scene sideways, clear of the copy;
// `follow` stops are measured from the player who buzzed.
const STOPS = [
  { eye: [6.6, 4.9, 21.8], look: [0.2, 4.2, 0], shift: 0.19 },
  { eye: [1.0, 2.5, 5.0], look: [0, 1.95, 0.2], shift: -0.2, follow: true },
  { eye: [0.9, 5.0, 9.9], look: [0, 5.15, -2.5], shift: 0.2 },
  { eye: [0.7, 2.95, 6.2], look: [0.1, 2.35, -0.4], shift: -0.2 },
  { eye: [-0.9, 5.0, 9.2], look: [0, 5.15, -2.5], shift: 0.2 },
  { eye: [0, 6.2, 27], look: [0, 4.0, -1], shift: 0 },
];
// The same for the scrolled story, one per entry of SCROLL_STEPS.
const STORY_STOPS = [
  // The name of the app is written across the front of the stage.
  { eye: [-1.0, 5.2, 21.5], look: [0, 3.9, -0.5], shift: 0, lift: 0.22 },
  { eye: [0.9, 5.0, 9.9], look: [0, 5.15, -2.5], shift: 0.2 },
  { eye: [-0.9, 5.0, 9.6], look: [0, 5.15, -2.5], shift: -0.2 },
  { eye: [1.0, 4.8, 15.5], look: [0, 3.9, -0.5], shift: 0.2 },
  { eye: [-1.0, 4.5, 16.5], look: [0, 3.5, 0], shift: -0.19 },
  { eye: [0.7, 2.95, 6.2], look: [0.1, 2.35, -0.4], shift: 0.2 },
  { eye: [1.0, 2.9, 6.6], look: [0, 2.3, 0.2], shift: -0.2, follow: true },
  { eye: [4.2, 4.2, 17.0], look: [1.2, 3.7, 0], shift: 0.2 },
];
const MODES = ['round', 'buzzer', 'board', 'master', 'scores', 'round'];

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const ramp = (t, from, to) => clamp01((t - from) / (to - from));
const smooth = (x) => x * x * (3 - 2 * x);
const easeOutBack = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const mixArray = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);

// Time, camera and target along the intro: the empty stage, the board, the whole
// studio as it changes colour, the arriving teams, the question, then the winning
// table, and back to the page's opening view.
const PAN = [
  { at: 0, eye: [-1.2, 4.6, 18.5], look: [0, 3.5, -0.5] },
  { at: 2.2, eye: [0.5, 5.2, 9.2], look: [0, 5.0, -2.5] },
  { at: 6.6, eye: [-0.5, 5.2, 8.7], look: [0, 5.0, -2.5] },
  { at: 8.7, eye: [0, 4.9, 15.2], look: [0, 4.0, -0.8] },
  { at: 11.4, eye: [1.2, 4.6, 16.2], look: [0, 3.5, 0] },
  { at: 14.8, eye: [-0.8, 4.3, 15.4], look: [0, 3.4, 0] },
  { at: 17.1, eye: [-0.4, 4.7, 10.6], look: [0, 4.5, -2] },
  { at: 18.9, eye: [0.4, 3.5, 8.8], look: [0.8, 3.3, -0.8] },
  { at: 20.9, eye: [3.5, 2.5, 7.9], look: [5.0, 2.1, 2.2] },
  { at: 22.9, eye: [4.6, 3.5, 13.0], look: [2.6, 3.2, 0.8] },
];

/** A smooth curve through the PAN points that comes to rest on `end`. */
function panPose(t, end) {
  const points = [...PAN.map((point) => ({ ...point, shift: 0 })), { ...end, at: INTRO_SECONDS }];
  const values = points.map(({ eye, look, shift }) => [...eye, ...look, shift]);
  const last = points.length - 1;
  let i = 0;
  while (i < last - 1 && t > points[i + 1].at) i += 1;
  const slope = (n, k) =>
    n === last
      ? 0
      : (values[n + 1][k] - values[Math.max(0, n - 1)][k]) /
        (points[n + 1].at - points[Math.max(0, n - 1)].at);
  const span = points[i + 1].at - points[i].at;
  const x = clamp01((t - points[i].at) / span);
  const pose = values[i].map(
    (from, k) =>
      (1 + 2 * x) * (1 - x) ** 2 * from +
      x * (1 - x) ** 2 * span * slope(i, k) +
      x * x * (3 - 2 * x) * values[i + 1][k] +
      x * x * (x - 1) * span * slope(i + 1, k),
  );
  return { eye: pose.slice(0, 3), look: pose.slice(3, 6), shift: pose[6] };
}

export function createStudio(canvas, { colors, compact = false, still = false, onRound }) {
  const kit = createStudioKit(canvas, {
    compact,
    still,
    groundAt(x, z) {
      const out = Math.hypot(x, z);
      return out < 7.2 ? 0.375 : out < 8.3 ? 0.155 : 0.02;
    },
  });
  const { scene, camera, size, palette, mats, css, track, standard, mesh, canvasTexture } = kit;
  const { disc, band, dummy, wallMaterial, key, rimA, rimB, burst, moveConfetti } = kit;
  let disposed = false;

  function drawGlyph(surface, glyph, size = 0.62) {
    const { ctx, width, height, texture } = surface;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(height * size)}px ${BRAND_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, width / 2, height * 0.53);
    texture.needsUpdate = true;
  }

  /* ---- Set 1: the quiz round ---- */
  const show = createQuizShow({ track, mats, palette, canvasTexture, font: BRAND_FONT, css });
  scene.add(show.group);
  disc(7.2, 0.36, 0, show.group);
  band(7.2, 0.035, 0.36, show.group);
  disc(8.3, 0.14, 0, show.group);
  const edge = mesh(new THREE.TorusGeometry(8.34, 0.03, 10, 140), mats.strip, scene, [0, 0.1, 0]);
  edge.rotation.x = Math.PI / 2;
  edge.castShadow = false;

  /* ---- The audience: dark heads and shoulders between the camera and the stage ---- */
  const crowdMaterial = standard({ roughness: 0.9, metalness: 0 });
  const crowd = [];
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < 17; i += 1) {
      crowd.push({
        x: (i - 8 + (row % 2) * 0.5) * 1.12 + Math.sin(i * 7.3 + row) * 0.13,
        y: 0.98 + Math.sin(i * 3.7 + row * 2) * 0.09,
        z: 9.7 + row * 1.15 - Math.abs(i - 8) ** 2 * 0.012,
        phase: i * 2.4 + row,
        arms: (i * 5 + row * 3) % 7 < 4,
      });
    }
  }
  const crowdHeads = new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(0.23, 18, 14)),
    crowdMaterial,
    crowd.length,
  );
  const crowdBodies = new THREE.InstancedMesh(
    track(new THREE.CapsuleGeometry(0.3, 0.5, 6, 16)),
    crowdMaterial,
    crowd.length,
  );
  const crowdArms = new THREE.InstancedMesh(
    track(new THREE.CapsuleGeometry(0.07, 0.6, 4, 10)),
    crowdMaterial,
    crowd.length * 2,
  );
  for (const part of [crowdHeads, crowdBodies, crowdArms]) {
    part.frustumCulled = false;
    scene.add(part);
  }

  /** `joy` runs from 0 (seated) to 1 (arms up). */
  function moveCrowd(joy) {
    crowd.forEach(({ x, y, z, phase, arms }, i) => {
      const lift = joy * (0.16 + Math.abs(Math.sin(clock * 6 + phase)) * 0.14);
      const sway = Math.sin(clock * 0.8 + phase) * 0.03;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.position.set(x + sway, y + 0.42 + lift, z);
      dummy.updateMatrix();
      crowdHeads.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x + sway * 0.5, y - 0.28 + lift, z);
      dummy.updateMatrix();
      crowdBodies.setMatrixAt(i, dummy.matrix);
      [-1, 1].forEach((side, k) => {
        const up = arms ? joy : 0;
        dummy.position.set(x + side * 0.34 + sway, y - 0.45 + lift + up * 1.05, z);
        dummy.rotation.set(
          0,
          0,
          -side * (0.1 + up * 0.18 + Math.sin(clock * 7 + phase) * 0.1 * up),
        );
        dummy.updateMatrix();
        crowdArms.setMatrixAt(i * 2 + k, dummy.matrix);
      });
    });
    for (const part of [crowdHeads, crowdBodies, crowdArms]) part.instanceMatrix.needsUpdate = true;
  }

  /* ---- The letter board ---- */
  const board = new THREE.Group();
  board.position.set(0, 8.0, -2.4);
  board.scale.setScalar(0.66);
  scene.add(board);
  const tileFace = standard({ metalness: 0.2, roughness: 0.4 });
  const letterMaterials = [];
  const letterGeometry = track(new THREE.PlaneGeometry(1.0, 1.28));
  const boxGeometry = track(new RoundedBoxGeometry(1.08, 1.38, 0.3, 5, 0.11));
  const frameGeometry = track(new RoundedBoxGeometry(1.2, 1.5, 0.2, 4, 0.12));
  const tiles = [...WORD].map((letter, i) => {
    const offset = i - (WORD.length - 1) / 2;
    const holder = new THREE.Group();
    holder.position.set(offset * 1.3, 0, Math.abs(offset) ** 2 * 0.09);
    holder.rotation.y = -offset * 0.075;
    const frame = new THREE.Mesh(frameGeometry, mats.trim);
    frame.position.z = -0.24;
    holder.add(frame);
    const flip = new THREE.Group();
    const box = new THREE.Mesh(boxGeometry, tileFace);
    box.castShadow = true;
    flip.add(box);
    const surface = canvasTexture(256, 328);
    const material = track(
      new THREE.MeshBasicMaterial({ map: surface.texture, transparent: true, depthWrite: false }),
    );
    letterMaterials.push(material);
    const face = new THREE.Mesh(letterGeometry, material);
    face.position.z = 0.156;
    flip.add(face);
    holder.add(flip);
    board.add(holder);
    return { holder, flip, surface, letter };
  });

  /* ---- Theme and textures ---- */
  function drawAllText() {
    tiles.forEach((tile) => drawGlyph(tile.surface, tile.letter, 0.56));
    show.redraw();
  }

  let ownColors = colors;
  function setColors(next) {
    ownColors = next;
    paint(next);
  }

  function paint(next) {
    kit.setColors(next);
    tileFace.color.copy(palette.panel);
    letterMaterials.forEach((material) => material.color.copy(palette.primary));
    crowdMaterial.color.copy(palette.void).multiplyScalar(0.55);
    show.recolor();
    requestStill();
  }

  /* ---- Motion state ---- */
  let scrollTarget = 0;
  let scroll = 0;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let clock = 0;
  let last = 0;
  let frame = 0;
  let running = false;
  let intro = null;
  // The story told by scrolling: { time, target, slide }, or null.
  let story = null;
  let isCovered = false;
  let warmed = 0;
  let pressAge = 99;
  let joyUntil = 0;
  let joy = 0;

  /* The studio reacts to the round: a dip in the light for the buzz, confetti for the answer. */
  show.events.onBuzz = (seat, asked) => {
    pressAge = 0;
    if (asked !== null) onRound?.('buzz');
  };
  show.events.onCorrect = (seat, asked) => {
    pressAge = 0;
    joyUntil = clock + 3.2;
    if (!still) burst(seat.x * 0.6, 3.1, seat.z - 0.6, 1);
    if (asked !== null) onRound?.('correct');
  };

  const ownPreset = () =>
    THEME_PRESETS.findIndex(
      ({ colors: preset }) =>
        preset.accentPrimary === ownColors.accentPrimary && preset.bgVoid === ownColors.bgVoid,
    );

  /** Tries a few themes on the studio during the intro and ends on the real one. */
  function playPrelude(time) {
    const own = ownPreset();
    const chosen = trialAt(time, own) ?? own;
    if (chosen !== intro.theme) {
      intro.theme = chosen;
      paint(THEME_PRESETS[chosen]?.colors || ownColors);
    }
    show.setPrelude({ time, chosen, themes: THEME_PRESETS, slide: null });
  }

  function playStory(delta) {
    const gap = story.target - story.time;
    // Follows the scrolling softly, but doesn't race through the story after a jump.
    const isJump = still || Math.abs(gap) > 7;
    story.time += isJump ? gap : gap * (1 - Math.exp(-delta * 7));
    const { time } = story;
    if (time < 23.1 && show.celebrating()) {
      kit.clearConfetti();
      joyUntil = 0;
    }
    if (time < PRELUDE.end) {
      show.rewind();
      // Here the page tries the themes on, through setColors.
      show.setPrelude({ time, chosen: ownPreset(), themes: THEME_PRESETS, slide: story.slide });
      return;
    }
    show.setPrelude(null);
    show.setPart(time < 20.4 ? 'question' : time < 23.1 ? 'buzz' : 'correct');
  }

  const stops = () => (story ? STORY_STOPS : STOPS);

  function stopAt(index) {
    const { eye, look, shift, lift = 0, follow } = stops()[index];
    if (!follow) return { eye, look, shift, lift };
    // Seen from the middle of the stage, which is where the tables face.
    const { x, z } = show.winnerSpot();
    return {
      eye: [x - Math.sign(x) * eye[0], eye[1], z + eye[2]],
      look: [x + look[0], look[1], z + look[2]],
      shift,
      lift,
    };
  }

  function cameraFor(position) {
    const last = stops().length - 1;
    const index = Math.min(last - 1, Math.floor(position));
    const t = smooth(clamp01(position - index));
    const a = stopAt(index);
    const b = stopAt(index + 1);
    const close = Math.min(1, position, last - position);
    return {
      eye: mixArray(a.eye, b.eye, t),
      look: mixArray(a.look, b.look, t),
      shift: a.shift + (b.shift - a.shift) * t,
      lift: a.lift + (b.lift - a.lift) * t,
      // Only the app's tour ends with copy under a wide shot.
      wide: story ? 0 : smooth(clamp01(position - last + 1)),
      close: smooth(clamp01(close)),
    };
  }

  function placeCamera(pose) {
    const narrow = camera.aspect < 1.15;
    const fit = narrow ? Math.min(2.2, 1.12 / camera.aspect) : Math.max(1, 1.62 / camera.aspect);
    const reach = 1 + (fit - 1) * (1 - (pose.close || 0) * 0.35);
    const [lx, ly, lz] = pose.look;
    camera.position.set(
      lx + (pose.eye[0] - lx) * reach + pointer.sx * (0.7 - (pose.close || 0) * 0.45),
      ly + (pose.eye[1] - ly) * reach - pointer.sy * 0.35,
      lz + (pose.eye[2] - lz) * reach,
    );
    camera.lookAt(lx, ly, lz);
    const w = size.width;
    const h = size.height;
    const offsetX = narrow ? 0 : -pose.shift * w;
    const offsetY = narrow
      ? Math.abs(pose.shift) * h * 0.92 + (pose.wide || 0) * h * 0.3
      : (pose.wide || 0) * h * 0.23;
    camera.setViewOffset(w, h, offsetX, offsetY + (pose.lift || 0) * h, w, h);
  }

  function update(delta) {
    clock += delta;
    if (intro) {
      intro.time += delta;
      if (intro.time < PRELUDE.end) playPrelude(Math.max(0, intro.time));
      else show.setPrelude(null);
      const caption = captionAt(CAPTIONS, intro.time);
      if (caption !== intro.caption) {
        intro.caption = caption;
        intro.onCaption?.(caption);
      }
      if (!intro.pressed && intro.time >= PAYOFF_AT) {
        intro.pressed = true;
        intro.onPress?.();
      }
      if (intro.time >= INTRO_SECONDS) finishIntro();
    }
    if (story) playStory(delta);
    const teller = intro || story;
    const it = teller ? teller.time : INTRO_SECONDS;
    // The studio lights fade up as the camera starts to move.
    const lightsUp = intro ? smooth(ramp(it, 0, 1.8)) : 1;

    scroll += (scrollTarget - scroll) * (still ? 1 : 1 - Math.exp(-delta * 5));
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-delta * 3));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-delta * 3));

    /* Camera */
    const pose = cameraFor(scroll);
    placeCamera(
      intro ? { ...panPose(it, pose), close: 1 - smooth(ramp(it, 21.8, INTRO_SECONDS)) } : pose,
    );

    /* Lights */
    const flash = Math.exp(-pressAge * 4.5);
    const focusX = pose.look[0];
    const lit = 0.06 + 0.94 * lightsUp;
    key.position.set(focusX + 4.5, 12, 9.5);
    key.target.position.set(focusX, 1.2, 0);
    key.intensity = 330 * lit * (1 + flash * 0.25) * (1 - show.focus() * 0.45);
    rimA.position.set(-9.5, 6, 6);
    rimB.position.set(9.5, 6, 6);
    const near = 1 - (pose.wide || 0) * 0.9;
    rimA.intensity = 55 * lit * near;
    rimB.intensity = 45 * lit * near;
    scene.environmentIntensity = 0.3 * lit;
    wallMaterial.uniforms.level.value = lightsUp;
    mats.strip.color.copy(palette.primary).multiplyScalar(0.1 + lightsUp * 0.9);

    /* The round */
    pressAge += delta;
    if (!story) show.setMode(MODES[Math.round(scroll)]);
    if (still) show.settle();
    else show.update(delta, clock);
    joy += ((clock < joyUntil ? 1 : 0) - joy) * (1 - Math.exp(-delta * 5));
    moveCrowd(joy);
    const { x, z } = show.winnerSpot();
    kit.moveSpots(delta, show.celebrating(), { x: x + 0.35, z });

    /* Letter board */
    tiles.forEach((tile, i) => {
      const shown = teller
        ? easeOutBack(ramp(it, LETTERS_AT + i * 0.17, LETTERS_AT + 0.7 + i * 0.17))
        : 1;
      const jolt = Math.exp(-pressAge * 3.4) * Math.sin(pressAge * 15 - i * 0.9) * 0.34;
      tile.flip.rotation.y = Math.PI * (1 - shown);
      tile.flip.rotation.x = jolt + (still ? 0 : Math.sin(clock * 0.9 + i * 0.6) * 0.035);
    });

    moveConfetti(delta, clock);
  }

  function loop(now) {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    // A frame's timestamp can be slightly older than the start() that asked for it.
    const raw = Math.max(0, now - last) / 1000;
    last = now;
    if (isCovered && warmed >= WARM_FRAMES) return;
    warmed += 1;
    if (intro && intro.time < -MESS_LIFTS && intro.frames >= WARM_FRAMES) {
      intro.time = Math.min(intro.time + raw, -MESS_LIFTS);
      return;
    }
    if (intro) intro.frames += 1;
    kit.watchSpeed(raw);
    // The intro keeps to its time even when a slow device skips frames.
    update(Math.min(raw, intro ? 0.12 : 0.05));
    kit.draw();
  }

  let stillFrame = 0;
  function requestStill() {
    if (!still || stillFrame) return;
    stillFrame = requestAnimationFrame(() => {
      stillFrame = 0;
      update(0.001);
      kit.draw();
    });
  }

  function start() {
    if (still) {
      requestStill();
      return;
    }
    if (running) return;
    running = true;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(frame);
  }

  function finishIntro() {
    const done = intro?.onDone;
    if (intro) {
      show.setPrelude(null);
      paint(ownColors);
      intro.onCaption?.('');
    }
    intro = null;
    done?.();
  }

  const raycaster = new THREE.Raycaster();
  const cursor = new THREE.Vector2();
  function playerAt(clientX, clientY) {
    if (intro || story || scroll > 0.6) return -1;
    cursor.set((clientX / size.width) * 2 - 1, -(clientY / size.height) * 2 + 1);
    raycaster.setFromCamera(cursor, camera);
    return show.playerAt(raycaster);
  }

  setColors(colors);
  drawAllText();
  if (still) show.freeze();
  // The brand face may still be loading; repaint the lettering once it is in.
  document.fonts
    ?.load(`800 64px ${BRAND_FONT}`, `${WORD}`)
    .then(() => {
      if (!disposed) {
        drawAllText();
        requestStill();
      }
    })
    .catch(() => {});
  return {
    resize(width, height) {
      kit.resize(width, height);
      requestStill();
    },
    start,
    stop,
    setColors,
    playerAt,
    buzz: show.buzz,
    playRound: () => show.restart(1.4),
    setScroll(value) {
      scrollTarget = Math.min(stops().length - 1, Math.max(0, value));
      requestStill();
    },
    /** Which slide the board shows in the question types section. */
    setSlide(index) {
      show.setSlide(index);
      requestStill();
    },
    setPointer(x, y) {
      pointer.x = x;
      pointer.y = y;
    },
    playIntro(handlers) {
      if (still) {
        handlers.onDone?.();
        return;
      }
      kit.clearConfetti();
      pressAge = 99;
      joyUntil = 0;
      show.restart(ROUND_START);
      intro = {
        time: -MESS_SECONDS,
        frames: 0,
        pressed: false,
        caption: '',
        theme: trialAt(0, ownPreset()) ?? ownPreset(),
        ...handlers,
      };
      playPrelude(0);
    },
    skipIntro: finishIntro,
    /** Tells the intro's story up to `time`; scrolling calls this instead of playIntro. */
    setStory(time, slide) {
      if (!story) {
        story = { time, target: time };
        show.restart();
      }
      story.target = time;
      story.slide = slide;
      requestStill();
    },
    /** Letters the show in another font as soon as that has loaded. */
    async setFont(font) {
      await document.fonts?.load(`700 64px ${font}`).catch(() => {});
      if (disposed) return;
      show.setFont(font);
      requestStill();
    },
    /** True while the page hides the whole stage, which then rests. */
    setCovered(next) {
      isCovered = next;
    },
    dispose() {
      disposed = true;
      stop();
      cancelAnimationFrame(stillFrame);
      for (const part of [crowdHeads, crowdBodies, crowdArms]) part.dispose();
      kit.dispose();
    },
  };
}
