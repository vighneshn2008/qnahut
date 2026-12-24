import * as THREE from 'three';
import { THEME_PRESETS } from '../../data/defaultTheme.js';
import { applyPreset } from '../../utils/theme.js';
import { createArena } from '../stage/arena.js';
import { createCrowd } from '../stage/crowd.js';
import { clamp01, rise, smooth } from '../stage/shapes.js';
import { FONT } from '../stage/type.js';
import { createHall } from './hall.js';
import { createMess } from './mess.js';
import { createPlayDesk } from './playDesk.js';
import { createQuizShow, STAGE } from './quizShow.js';
import { createShowName } from './showName.js';
import {
  captionAt,
  CAPTIONS,
  INTRO_SECONDS,
  LIGHTS_ON,
  MESS,
  OPENING,
  PAYOFF_AT,
  PRELUDE,
  ROUND_START,
  TITLE_FOR,
  trialAt,
} from './story.js';

/**
 * The quiz studio behind the landing page: one live quiz show. The website opens
 * the show with its name on the stage and tells the story as the page scrolls; the
 * app plays the same story by itself, or a single round on its home page. Whatever
 * happens, it happens on the same set, and comes to rest on a good moment.
 */

// One stop per section of the app's tour. `shift` moves the scene sideways, clear of the
// copy; `push` is how far the camera creeps on while the page stays at the stop;
// `follow` stops are measured from the player who buzzed.
const STOPS = [
  { eye: [4.6, 3.3, 20.4], look: [0.2, 3.75, 0], shift: 0.165 },
  { eye: [1.0, 2.7, 6.4], look: [0, 2.2, 0.2], shift: -0.2, near: 0.35, follow: true },
  { eye: [1.3, 4.7, 9.9], look: [0, 4.85, -2.5], shift: 0.2 },
  { eye: [0.7, 2.95, 6.4], look: [0.1, 2.3, -0.4], shift: -0.2, near: 0.35 },
  { eye: [-1.6, 4.2, 15.6], look: [0, 3.9, 0], shift: 0.2 },
  { eye: [0, 5.4, 25], look: [0, 3.9, -1], shift: 0, wide: 1 },
];
// The same for the scrolled story, one per entry of SCROLL_STEPS.
const STORY_STOPS = [
  { eye: [0, 2.5, 18.2], look: [0, 2.95, 0], shift: 0, lift: 0.14 },
  {
    eye: [2.2, 4.2, 9.9],
    look: [0, 4.4, -2.5],
    push: [-0.9, 0.2, -0.9],
    shift: 0.21,
    roll: 0.02,
  },
  {
    eye: [-2.4, 4.1, 9.6],
    look: [0, 4.4, -2.5],
    push: [1.0, 0.2, -0.5],
    shift: -0.21,
    roll: -0.02,
  },
  { eye: [3.4, 3.2, 16.8], look: [0, 3.6, -0.5], push: [-3.4, 0.9, -0.6], shift: 0.2 },
  { eye: [-3.4, 4.4, 17.6], look: [0, 2.9, 0], push: [2.6, -0.4, -0.8], shift: -0.165 },
  {
    // Over the quiz master's shoulder, into the hall.
    eye: [2.35, 2.45, -4.1],
    look: [-0.15, 2.2, 1.6],
    push: [-0.5, 0.1, 0.5],
    shift: 0.17,
    near: 0.5,
    via: [9.5, 6.2, 6.5],
  },
  {
    eye: [1.6, 2.7, 7.0],
    look: [0, 2.3, 0.1],
    push: [-0.3, -0.35, -0.9],
    shift: -0.2,
    roll: 0.035,
    near: 0.35,
    follow: true,
    via: [1.4, 5.6, 5.4],
  },
  { eye: [-3.2, 3.1, 19.2], look: [0.6, 3.75, 0], push: [2.4, 0.3, 0.6], shift: 0.165 },
];
// The end of the website, where the whole cast takes a bow.
const FINALE = { eye: [0, 2.6, 21.2], look: [0, 3.0, 0], shift: 0 };
const MODES = ['round', 'buzzer', 'board', 'master', 'scores', 'round'];

const mixArray = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);

// Time, camera and target along the intro: the empty stage, the board, the whole
// studio as it changes colour, the arriving teams, the question, then the winning
// table, and back to the page's opening view.
const PAN = [
  { at: 0, eye: [-2.4, 2.4, 18.5], look: [0, 3.4, -0.5] },
  { at: 2.2, eye: [1.2, 4.6, 9.6], look: [0, 4.75, -2.5] },
  { at: 6.6, eye: [-1.0, 4.7, 8.8], look: [0, 4.75, -2.5] },
  { at: 8.7, eye: [-1.6, 4.4, 15.0], look: [0, 3.9, -0.8] },
  { at: 11.4, eye: [2.6, 4.4, 17.3], look: [0, 3.6, 0] },
  { at: 14.8, eye: [-2.2, 4.2, 16.0], look: [0, 3.55, 0] },
  { at: 17.1, eye: [-0.6, 4.4, 10.6], look: [0, 4.3, -2] },
  { at: 18.9, eye: [0.4, 3.4, 8.8], look: [0.8, 3.2, -0.8] },
  { at: 20.9, eye: [3.4, 2.5, 7.8], look: [5.0, 2.2, 2.2] },
  { at: 22.9, eye: [4.6, 3.3, 13.0], look: [2.6, 3.1, 0.8] },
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

/** Heads in rows of `across`, in front of the stage. */
const rowsOf = (count, across) =>
  Array.from({ length: count * across }, (_, k) => {
    const row = Math.floor(k / across);
    const i = k % across;
    const middle = (across - 1) / 2;
    return {
      x: (i - middle + (row % 2) * 0.5) * 1.12 + Math.sin(i * 7.3 + row) * 0.13,
      y: 0.36 + Math.sin(i * 3.7 + row * 2) * 0.08 - row * 0.12,
      z: 9.9 + row * 1.15 - (i - middle) ** 2 * 0.012,
      size: 1 + Math.sin(i * 5.1 + row * 4) * 0.06,
      phase: i * 2.4 + row,
    };
  });

/**
 * `onMoment(name, detail)` tells the page what has just happened on stage: 'flicker',
 * 'land', 'tape', 'strain' and 'snap' in the mess before the show, 'lamp', 'letter' and
 * 'bang' as it opens ('hello' on the home page, or just 'open' without a show), then 'type',
 * 'design', 'slide', 'theme', 'rise', 'join', 'buzz', 'correct' and 'win', and 'zap' where
 * somebody touches the stage. The round that a visitor plays is told by its page.
 */
export function createStudio(
  canvas,
  { colors, effects, compact = false, still = false, onMoment = () => {} },
) {
  const arena = createArena(canvas, {
    compact,
    still,
    groundAt: (x, z) => (Math.hypot(x, z) < STAGE.width ? STAGE.height + 0.01 : 0.01),
  });
  const { camera, size, palette, floor, key, rimA, rimB, beams } = arena;
  floor.setStage({ ...STAGE, rings: 8 });
  const show = createQuizShow(arena, { still });
  const name = createShowName(arena);
  const crowd = createCrowd(arena, rowsOf(2, 21));
  const hall = createHall(arena);
  const desk = createPlayDesk(arena);
  const chosen = {};
  let disposed = false;

  /* ---- State ---- */
  let clock = 0;
  let last = 0;
  let frame = 0;
  let running = false;
  // The mess before the show, and when its tape gives way: { time, snap, onDone, … }.
  let mess = null;
  let messy = null;
  // The app's intro: { time, pressed, caption, theme, … }, or null.
  let intro = null;
  // The story told by scrolling: { time, target, slide }, or null.
  let story = null;
  // The opening, in seconds since the lights went out, and its timetable. Infinity once it
  // is over.
  let opening = Infinity;
  let plan = OPENING;
  let isHome = false;
  // Which part of the website is on: its 'story', the round to 'play' or the 'finale'.
  let act = 'story';
  // The round that the visitor plays along with, as the page tells it, and where on the
  // window its button is, in pixels.
  let round = null;
  const spot = { x: 0, y: 0, width: 100 };
  const lean = { x: 0, near: 0 };
  // Where the page is: two steps for every stop, one at rest and one on the way.
  const scroll = { target: 0, now: 0 };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let joyUntil = -9;
  let nameFlash = -9;
  let glintAt = -9;
  const guest = { seat: null, at: -9 };
  const mood = { dim: 0, key: 1, rimA: 1, rimB: 1, joy: 0, pulse: 0 };
  const flare = new THREE.Color();

  /* Things that happen a little later. */
  const cues = [];
  const cue = (wait, action) => !still && cues.push({ at: clock + wait, action });
  function runCues() {
    if (!cues.length) return;
    const due = cues.filter(({ at }) => at <= clock);
    const waiting = cues.filter(({ at }) => at > clock);
    cues.splice(0, cues.length, ...waiting);
    for (const { action } of due) action();
  }

  const stops = () => (story ? STORY_STOPS : STOPS);
  /** How far down the page the camera is, in sections. */
  const placeNow = () => {
    const step = Math.floor(scroll.now / 2);
    return step + Math.max(0, scroll.now - step * 2 - 1);
  };
  /** True while the name stands on the stage: it is the title then. */
  const isTitle = () => {
    if (act === 'finale') return true;
    if (intro) return intro.time < -0.7;
    return Boolean(story) && act === 'story' && placeNow() < 0.45;
  };

  /* ---- The big moments ---- */

  /** Rockets behind the big screen, one after another. */
  function rockets(count, every = 0.3) {
    const tints = ['primary', 'text', 'secondary', 'primary', 'success', 'text', 'primary'];
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 ? 1 : -1;
      arena.fireworks.launch(side * (4.4 + ((i * 1.7) % 4.4)), 6.4 + ((i * 2.3) % 2.6), -6.6, {
        wait: i * every,
        wide: 6 + ((i * 1.3) % 2),
        color: tints[i % tints.length],
      });
    }
  }

  // Fire and sparks stay behind the teams, far from the audience at the front of the stage.
  function fires({ out = 4.9, z = -2.4, tall = 4.8, seconds = 1.6 } = {}) {
    for (const side of [-1, 1]) arena.flames.fire(side * out, STAGE.height, z, { tall, seconds });
  }

  function fountains({ out = 6.6, z = -1.5, seconds = 2.6, speed = 9.5 } = {}) {
    for (const side of [-1, 1])
      arena.sparks.light(side * out, STAGE.height, z, { seconds, speed, wide: 0.12, life: 1.25 });
  }

  /** Everything at once. */
  function explode() {
    arena.burst.flash(0, 2.9, -1.4, palette.primary, 34);
    floor.wave(0, 4.6, palette.primary, { power: 1, speed: 12, life: 2 });
    arena.shake(1);
    fires();
    fountains();
    cue(0.12, () => fires({ out: 6.6, z: -2.2, tall: 5.8, seconds: 1.5 }));
    rockets(6, 0.34);
    show.cheer();
    joyUntil = clock + 4.6;
    nameFlash = clock;
    glintAt = clock + 2.4;
  }

  /** The end of the opening, and of the page. */
  function bang() {
    explode();
    onMoment('bang');
  }

  /** The everyday version of it. */
  function hello() {
    arena.burst.flash(0, 5.05, -3.6, palette.primary, 19);
    floor.wave(0, 2, palette.primary, { power: 0.9, speed: 12, life: 1.7 });
    fountains();
    show.cheer();
    joyUntil = clock + 1.6;
    nameFlash = clock;
    glintAt = clock + 1.2;
    mood.pulse = 1;
    onMoment('hello');
  }

  show.events.onBuzz = (seat, asked) => {
    if (!still) arena.strike(seat.buzzer);
    nameFlash = clock;
    onMoment('buzz', asked);
  };
  show.events.onCorrect = (seat, asked) => {
    const { x, z } = seat.spot;
    joyUntil = clock + 4;
    nameFlash = clock;
    onMoment('correct', asked);
    if (still) return;
    arena.burst.flash(x, 2.6, z - 1.6, palette.success, 15);
    floor.wave(x, z, palette.success, { power: 0.8, speed: 8, life: 2 });
    arena.confetti.burst(x + 0.3, 2.4, z, { power: 0.95, part: 0.3, lean: 0.05, wide: 0.8 });
    cue(0.14, () => {
      for (const side of [-1, 1])
        arena.confetti.burst(side * 6.1, 1.1, 2.2, { power: 0.9, part: 0.17, lean: side * -0.03 });
    });
    fountains();
    if (!story) return;
    // The tables rise by their scores, and the sky opens over the winner.
    cue(2.1, () => {
      arena.shake(0.35);
      onMoment('win');
      floor.wave(0, 0, palette.primary, { power: 0.8, speed: 9, life: 1.9 });
      fires({ out: 6.5, z: -1.9, tall: 5.6, seconds: 2 });
      rockets(7, 0.36);
    });
  };
  show.events.onJoin = (seat, i) => {
    Object.assign(guest, { seat, at: clock });
    const { x, z } = seat.spot;
    floor.wave(x, z, palette.success, { power: 0.6, speed: 7, life: 1.6 });
    const { buzzer } = seat;
    arena.sparks.light(buzzer.x, buzzer.y, buzzer.z, {
      seconds: 0.16,
      speed: 6,
      wide: 0.55,
      life: 0.9,
    });
    if (i === show.seats.length - 1) joyUntil = clock + 2.2;
    onMoment('join', i);
  };
  show.events.onType = () => onMoment('type');
  show.events.onDesign = () => {
    cue(0.5, () => {
      arena.burst.flash(0, 5.05, -3.6, palette.primary, 21);
      floor.wave(0, -1.6, palette.primary, { power: 0.6, speed: 9, life: 1.7 });
      mood.pulse = 1;
    });
    onMoment('design');
  };
  show.events.onDesks = () => {
    floor.wave(0, 0, palette.primary, { power: 0.6, speed: 6, life: 1.6 });
    onMoment('rise');
  };

  /* ---- Theme ---- */
  let own = { colors, effects };

  function paint(next, choices = {}) {
    Object.assign(chosen, choices);
    arena.setTheme(next, { ...choices, background: choices.background });
    show.recolor(choices);
    crowd.recolor();
    hall.recolor();
    desk.recolor();
    asleep.copy(palette.raised).lerp(palette.text, 0.16);
    requestStill();
  }

  /** The whole set changes its clothes, with a wave of the new light running over it. */
  function flourish() {
    if (still || !running) return;
    floor.wave(0, -0.4, palette.primary, { power: 0.9, speed: 13, life: 1.5 });
    if (!isTitle()) arena.burst.flash(0, 5.05, -3.6, palette.primary, 17);
    mood.pulse = 1;
    nameFlash = clock;
    onMoment('theme');
  }

  function setTheme(next, choices) {
    const isNew =
      next.accentPrimary !== own.colors.accentPrimary || next.bgVoid !== own.colors.bgVoid;
    own = { colors: next, effects: choices };
    paint(next, choices);
    if (isNew) flourish();
  }

  const ownPreset = () =>
    THEME_PRESETS.findIndex(
      ({ colors: preset }) =>
        preset.accentPrimary === own.colors.accentPrimary && preset.bgVoid === own.colors.bgVoid,
    );

  /* ---- Telling the story ---- */

  /** How much of the title has given way to the story: 0 to 1. */
  const leaveAt = (time) => rise(time, -1.3, 0.5);

  /** Tries a few themes on the studio during the intro and ends on the real one. */
  function playPrelude(time) {
    const mine = ownPreset();
    const wanted = trialAt(time, mine) ?? mine;
    if (wanted !== intro.theme) {
      intro.theme = wanted;
      const preset = THEME_PRESETS[wanted];
      const look = preset ? applyPreset(own, preset) : own;
      paint(look.colors, look.effects);
      flourish();
    }
    show.setPrelude({
      time,
      chosen: wanted,
      themes: THEME_PRESETS,
      slide: null,
      leave: leaveAt(time),
    });
  }

  function playStory(delta) {
    const gap = story.target - story.time;
    // Follows the scrolling softly, but doesn't race through the story after a jump.
    const isJump = still || Math.abs(gap) > 7;
    story.time += isJump ? gap : gap * (1 - Math.exp(-delta * 7));
    const { time } = story;
    if (time < 23.1 && show.celebrating()) {
      arena.clear();
      cues.length = 0;
      joyUntil = -9;
    }
    const isFinale = act === 'finale';
    if (isFinale || time < PRELUDE.end) {
      show.rewind();
      // Here the page tries the themes on, through setTheme.
      show.setPrelude({
        time: isFinale ? -1 : time,
        chosen: ownPreset(),
        themes: THEME_PRESETS,
        slide: isFinale ? null : story.slide,
        leave: isFinale ? 0 : clamp01(placeNow()),
      });
      return;
    }
    show.setPrelude(null);
    show.setPart(time < 20.4 ? 'question' : time < 23.1 ? 'buzz' : 'correct');
  }

  /* ---- The round that a visitor plays along with ---- */

  const point = new THREE.Vector3();
  const { buzzer } = desk;
  // The colour of a buzzer that nobody may press.
  const asleep = new THREE.Color();

  /** What the stage does when the round moves on. */
  function answerRound({ step, press, scores }) {
    const seat = show.seats[press?.team];
    if (step === 'ready') floor.wave(0, 0, palette.primary, { power: 0.6, speed: 9, life: 1.6 });
    if (step === 'first') {
      arena.strike(seat ? seat.buzzer : buzzer.topOf(point));
      if (!seat) {
        buzzer.hit();
        floor.wave(0, 5, palette.secondary, { power: 0.9, speed: 11, life: 1.7 });
      }
    }
    if (step === 'cheer' || (step === 'answer' && seat && press.isRight)) {
      const { x, z } = seat ? seat.spot : { x: 0, z: 1.6 };
      joyUntil = clock + 3;
      arena.burst.flash(x, 2.6, z - 1.8, palette.success, seat ? 13 : 30);
      floor.wave(x, z, palette.success, { power: 0.8, speed: 9, life: 1.8 });
      for (const side of [-1, 1])
        arena.confetti.burst(side * 6.1, 1.1, 2.2, {
          power: 0.95,
          part: seat ? 0.12 : 0.34,
          lean: side * -0.04,
        });
      if (!seat) {
        fires({ out: 6.5, z: -1.9, tall: 5.6, seconds: 1.4 });
        fountains();
      }
    }
    if (step === 'done') {
      const isWon = scores.you > 0 && scores.you >= Math.max(...scores.teams);
      if (isWon) explode();
      else if (Math.max(...scores.teams) > 0) {
        joyUntil = clock + 3;
        rockets(3, 0.4);
        fountains();
      }
    }
  }

  /** The buzzer on the visitor's desk: what it says, how it is lit and the time left. */
  function dressBuzzer(delta) {
    const { step = 'idle', press, seconds = 5 } = round || {};
    const isYou = press?.team === -1;
    const left = step === 'open' ? clamp01(1 - (clock - round.at) / seconds) : 1;
    let look = { color: asleep, lit: 0.05, text: 'WAIT', ring: asleep };
    if (step === 'idle') look = { color: palette.secondary, lit: 0.5, text: 'START' };
    else if (step === 'open') look = { color: palette.secondary, lit: 0.75, text: 'BUZZ', left };
    else if (step === 'done') look = { color: palette.secondary, lit: 0.5, text: 'AGAIN' };
    else if (isYou)
      look = { color: palette.success, lit: 0.9, text: 'FIRST!', ring: palette.success };
    buzzer.set(look);
    buzzer.update(delta);
    desk.light(look.ring || palette.primary, step === 'open' || isYou ? 0.5 : 0.28);
  }

  /** From the visitor's desk. Leans towards the team that has the floor. */
  function playPose(delta) {
    const { step = 'idle', press } = round || {};
    const seat = show.seats[press?.team];
    const isClose = ['first', 'answer', 'cheer'].includes(step);
    const ease = still ? 1 : 1 - Math.exp(-delta * 2.6);
    lean.x += ((isClose && seat ? seat.spot.x : 0) - lean.x) * ease;
    lean.near += ((isClose ? 1 : step === 'idle' ? 0 : 0.4) - lean.near) * ease;
    const drift = still ? 0 : Math.sin(clock * 0.23) * 0.5;
    return {
      eye: [drift + lean.x * 0.35, 3.3, 16 - lean.near * 1.3],
      look: [lean.x * 0.42, 3, -1],
      lift: camera.aspect < 1.15 ? 0.2 : 0.065,
      close: 1,
    };
  }

  /** The opening: three lamps, the name letter by letter, and then everything. */
  function playOpening(delta) {
    if (opening === Infinity) return;
    // Whoever scrolls on meanwhile finds the lights on.
    if (opening < plan.bang && placeNow() > 0.25) {
      opening = Infinity;
      onMoment('open');
      return;
    }
    const before = opening;
    opening += delta;
    const isNow = (at) => before < at && opening >= at;
    plan.lamps.forEach((at, i) => {
      if (!isNow(at)) return;
      arena.shake(0.22);
      floor.wave(lampAims[i].x, 2, palette.text, { power: 0.35, speed: 7, life: 1 });
      onMoment('lamp', i);
    });
    for (let i = 0; i < name.count; i += 1) {
      if (!isNow(plan.letters + i * plan.every)) continue;
      const { x, y, z } = name.spotOf(i);
      arena.sparks.light(x, y + 0.5, z, { seconds: 0.14, speed: 5.4, wide: 0.6, life: 0.85 });
      onMoment('letter', i);
    }
    if (isNow(plan.bang) && plan === OPENING) bang();
    else if (isNow(plan.bang)) {
      // On the home page a round begins right after.
      show.setPrelude(null);
      show.restart(-0.5);
      hello();
    }
    if (opening > plan.bang + 5) opening = Infinity;
  }

  /* ---- The camera ---- */

  function stopAt(index, through) {
    const stop = stops()[index];
    const { shift, lift = 0, roll = 0, follow, push = [0, 0, 0], via } = stop;
    const { wide = 0, near = 0 } = stop;
    const eye = stop.eye.map((value, k) => value + push[k] * smooth(through));
    if (!follow) return { eye, look: stop.look, shift, lift, roll, via, wide, near };
    // Seen from the middle of the stage, which is where the tables face.
    const { x, z } = show.winner().spot;
    const { look } = stop;
    return {
      eye: [x - Math.sign(x) * eye[0], eye[1], z + eye[2]],
      look: [x + look[0], look[1], z + look[2]],
      shift,
      lift,
      roll,
      via,
      wide,
      near,
    };
  }

  function cameraFor() {
    const end = stops().length - 1;
    const index = Math.min(end, Math.floor(scroll.now / 2));
    const inside = scroll.now - index * 2;
    const a = stopAt(index, clamp01(inside));
    const t = smooth(clamp01(inside - 1));
    if (index === end || t <= 0) return { ...a, close: index > 0 && index < end ? 1 : 0 };
    const b = stopAt(index + 1, 0);
    const mix = (from, to) => from + (to - from) * t;
    // Some ways lead round the stage instead of straight through it.
    const eye = b.via
      ? a.eye.map(
          (value, k) => (1 - t) ** 2 * value + 2 * t * (1 - t) * b.via[k] + t * t * b.eye[k],
        )
      : mixArray(a.eye, b.eye, t);
    return {
      eye,
      look: mixArray(a.look, b.look, t),
      shift: mix(a.shift, b.shift),
      lift: mix(a.lift, b.lift),
      roll: mix(a.roll, b.roll),
      wide: mix(a.wide, b.wide),
      near: mix(a.near, b.near),
      close: index === 0 ? t : index + 1 === end ? 1 - t : 1,
    };
  }

  /** The app's intro: from the name on the stage along the PAN points to the page. */
  function introPose(time, end) {
    const over = rise(time, 21.8, INTRO_SECONDS);
    // Lifted off the caption.
    const pan = { ...panPose(Math.max(0, time), end), lift: 0.07 * (1 - over), close: 1 - over };
    const t = rise(time, -1.5, 1.3);
    if (t >= 1) return pan;
    const [title] = STORY_STOPS;
    return {
      ...pan,
      eye: mixArray(title.eye, pan.eye, t),
      look: mixArray(title.look, pan.look, t),
      lift: 0.03 + (pan.lift - 0.03) * t,
      close: t,
    };
  }

  function placeCamera(pose) {
    const { shift = 0, lift = 0, roll = 0, wide = 0, close = 0, near = 0 } = pose;
    const isNarrow = camera.aspect < 1.15;
    let fit = Math.max(1, 1.62 / camera.aspect);
    if (isNarrow) fit = Math.min(2.35, 1.12 / camera.aspect);
    // The home page shows the stage in a strip beside its title: closer in a long one.
    else if (isHome) fit = Math.max(0.87, Math.min(1.3, 2.32 / camera.aspect));
    const reach = 1 + (fit - 1) * (1 - near);
    const [lx, ly, lz] = pose.look;
    // The opening starts low behind the audience and rises to where the page rests.
    const climb = opening === Infinity ? 0 : 1 - rise(opening, 0, plan.bang + 0.5);
    camera.position.set(
      lx + (pose.eye[0] - lx) * reach + pointer.sx * (0.7 - close * 0.45) - climb * 2.6,
      ly + (pose.eye[1] - ly) * reach - pointer.sy * 0.35 - climb * 1.1,
      lz + (pose.eye[2] - lz) * reach + climb * 3.2,
    );
    camera.lookAt(lx, ly, lz);
    camera.rotateZ(roll);
    const { width: w, height: h } = size;
    const offsetX = isNarrow ? 0 : -shift * w;
    const offsetY = isNarrow
      ? Math.abs(shift) * h * 0.92 + wide * h * 0.3 + lift * h * 1.1
      : wide * h * 0.23 + lift * h;
    camera.setViewOffset(w, h, offsetX, offsetY, w, h);
    camera.updateMatrixWorld();
  }

  /* ---- Light ---- */

  const lampAims = [
    { x: -3.9, y: 1.2, z: 1.8 },
    { x: 0, y: 1.6, z: -0.4 },
    { x: 3.9, y: 1.2, z: 1.8 },
  ];
  /** A lamp goes on with a flash of its filament, and then stays. */
  const lampLevel = (at) => (opening < at ? 0 : 1.5 + Math.exp(-(opening - at) * 8) * 3);

  function light(delta, pose) {
    const ease = (rate) => (still ? 1 : 1 - Math.exp(-delta * rate));
    const winner = show.winner();
    const celebrating = show.celebrating();
    const focus = show.focus();
    const isOver = opening === Infinity;
    const place = act === 'play' ? 1.5 : placeNow();
    const title = isTitle();
    let want = { dim: 0.12, key: 1, rimA: 1, rimB: 1 };
    let beam = { rest: 0.34 };
    let glow = null;
    let speed = 5;

    if (!isOver && opening < plan.bang) {
      // Dark, but for what each lamp lets out.
      const [a, b, c] = plan.lamps.map((at) => (opening > at ? 1 : 0));
      want = { dim: 1, key: 0.012 + (a + b + c) * 0.055, rimA: a * 1.3, rimB: c * 1.3 };
      beam = {
        each: lampAims.map((at, i) => ({ at, level: lampLevel(plan.lamps[i]) })),
        strength: 60 * b,
      };
      const letter = Math.floor((opening - plan.letters) / plan.every);
      if (letter >= 0) {
        const { x, y, z } = name.spotOf(Math.min(name.count - 1, letter));
        glow = { x, y: y + 0.4, z: z + 1.4, power: 14, color: palette.primary };
      }
      speed = 16;
    } else if (act === 'play') {
      const { step = 'idle', press } = round || {};
      const seat = show.seats[press?.team];
      const isGood = step === 'cheer' || (step === 'answer' && press.isRight);
      const at = seat ? seat.spot : desk.group.position;
      want.dim = { idle: 0.12, ready: 0.55, open: 0.3, first: 0.66, done: 0.05 }[step] ?? 0.2;
      if (step === 'first' || (isGood && seat))
        beam = { target: { x: at.x, y: seat ? 1.9 : at.y, z: at.z }, power: 0.7, strength: 150 };
      else beam = { rest: step === 'ready' ? 0.7 : 0.42 };
      if (seat && (step === 'first' || isGood))
        glow = {
          x: at.x,
          y: 2.7,
          z: at.z + 1.9,
          power: 7,
          color: isGood ? palette.success : palette.primary,
        };
    } else if (title) {
      want.dim = 0.05;
      beam = { rest: 0.5, spread: 1.9 };
      if (!isOver) speed = 15;
    } else if (
      (story && place > 0.45 && place < 0.98) ||
      (intro && intro.time < 1 && intro.time > -0.7)
    ) {
      // On the way to the first question the room goes dark, and only the board is lit.
      want = { dim: 0.86, key: 0.3, rimA: 0.7, rimB: 0.7 };
      beam = { target: { x: 0, y: 1.4, z: 0 }, power: 0.5, strength: 90 };
    } else if (guest.seat && clock - guest.at < 1.1 && !celebrating) {
      const { x, z } = guest.seat.spot;
      beam = { target: { x, y: 1.8, z }, power: 0.8, strength: 150 };
      want.dim = 0.4;
    } else if (celebrating) {
      const { x, z } = winner.spot;
      const y = 2 + (winner.lift || 0);
      beam = { target: { x: x + 0.3, y, z }, power: 0.75, strength: 170 };
      glow = { x, y: y + 0.8, z: z + 1.9, power: 5, color: palette.success };
      want.dim = 0.2;
    } else if (focus > 0) {
      const { x, z } = winner.spot;
      beam = { target: { x, y: 1.9, z }, power: 0.5, strength: 150 };
      glow = { x, y: 2.5, z: z + 1.9, power: 8 * focus, color: palette.primary };
      want.dim = 0.62 * focus;
      want.key = 1 - focus * 0.35;
    }
    // Out in the hall it is dark; the show is all the light there is.
    const inHall = smooth(clamp01((3 - camera.position.z) / 5));
    if (inHall > 0) {
      want.dim = Math.max(want.dim, inHall * 0.45);
      want.key *= 1 - inHall * 0.35;
    }
    for (const part of ['dim', 'key', 'rimA', 'rimB'])
      mood[part] += (want[part] - mood[part]) * ease(speed);
    mood.pulse *= Math.exp(-delta * 3.2);

    const joyful = clock < joyUntil ? 1 : 0;
    mood.joy += (joyful - mood.joy) * ease(joyful ? 6 : 2.2);
    arena.dim(mood.dim);
    const focusX = pose.look[0] * 0.8;
    key.position.set(focusX + 2.5, 14, 15.5);
    key.target.position.set(focusX * 0.6, 1.2, 0);
    key.angle = 0.52;
    key.intensity = 430 * mood.key;
    rimA.intensity = 1.1 * mood.rimA;
    rimB.intensity = 1.1 * mood.rimB;
    show.screen.glow(0.4 + mood.pulse + (celebrating ? 0.7 : 0));

    beams.update(delta, camera, beam);
    arena.update(delta, glow);
  }

  /** How brightly each letter of the name shines now. */
  function lightName(pose) {
    const passed = clock - nameFlash;
    const flash = passed >= 0 && passed < 2.5 ? Math.exp(-passed * 2.6) : 0;
    // Up close, bright letters over the board would only take away from it.
    const calm = 1 - 0.45 * clamp01(pose.close || 0) * (story && !show.celebrating() ? 1 : 0);
    name.light((i) => {
      let on = 1;
      if (opening < plan.bang) {
        const since = opening - plan.letters - i * plan.every;
        on = since < 0 ? 0 : 0.85 + Math.exp(-since * 7) * 2.6;
      }
      return on * calm + flash * (0.9 + 0.5 * Math.sin(passed * 13 - i * 0.9));
    });
  }

  /* ---- The mess before the show ---- */

  function startMess(onDone) {
    mess = mess || createMess(arena);
    arena.clear();
    cues.length = 0;
    joyUntil = -9;
    arena.showApart(true);
    arena.fadeIn(0.25);
    mess.group.visible = true;
    mess.update(0, -1);
    // Its clock starts as soon as it can be drawn, and the stage gets ready meanwhile.
    const mine = { time: 0, snap: MESS.snap, onDone, isBuilt: false, steps: getReady() };
    messy = mine;
    arena
      .build(mess.group)
      .catch(() => {})
      .then(() => (mine.isBuilt = true));
  }

  /** Readies the stage behind the mess bit by bit, so that it then appears without a hitch. */
  function* getReady() {
    yield* arena.prepare();
    // The last bit takes longest, so it waits until next to nothing moves.
    while (messy.time < MESS.words + MESS.wordsFor + 0.3) yield;
    const mine = messy;
    messy = null;
    arena.showApart(false);
    update(0);
    arena.draw();
    messy = mine;
    arena.showApart(true);
  }

  function leaveMess() {
    const { onDone } = messy;
    messy = null;
    mess.group.visible = false;
    arena.showApart(false);
    arena.setBright(1);
    key.penumbra = 0.8;
    // Gives the lights their own colours back.
    paint(own.colors, own.effects);
    onDone();
  }

  function playMess(delta) {
    const before = messy.time;
    messy.time += delta;
    const { time } = messy;
    // Whoever scrolls can't wait: it gives way at once, or is gone already.
    if (story && time > 0.4 && scroll.target > 0.08) messy.snap = Math.min(messy.snap, time);
    if (story && placeNow() > 0.25) {
      leaveMess();
      return;
    }
    const since = time - messy.snap;
    mess.update(time, since, { x: pointer.sx, y: pointer.sy });
    const { place, aim, level } = mess.light;

    const isNow = (at) => before < at && time >= at;
    if (isNow(MESS.light)) onMoment('flicker');
    [MESS.board, MESS.laptop, MESS.buzzer].forEach((at, i) => {
      if (!isNow(at)) return;
      arena.shake([0.7, 0.5, 0.3][i]);
      onMoment('land', i);
    });
    mess.times().forEach((at, i) => isNow(at) && onMoment('tape', i));
    if (isNow(MESS.strain)) onMoment('strain');
    if (isNow(messy.snap)) {
      arena.shake(1);
      onMoment('snap');
    }

    // The show's main light is all the light there is for now.
    key.position.copy(place);
    key.target.position.copy(aim);
    key.angle = 0.62;
    key.penumbra = 0.95;
    key.color.setRGB(1, 0.84, 0.62);
    key.intensity = 78 * level;
    rimA.intensity = rimB.intensity = 0;
    arena.dim(1);
    beams.update(delta, camera, { rest: 0 });
    flare.setRGB(1, 0.86, 0.68);
    arena.update(delta, {
      x: camera.position.x - 0.9,
      y: camera.position.y + 0.9,
      z: camera.position.z + 0.2,
      power: 7 * level,
      color: flare,
    });
    arena.setBright(1 - rise(since, MESS.fade, MESS.dark - 0.03));
    if (since > MESS.dark) leaveMess();
  }

  /* ---- One step of the show ---- */

  function update(delta) {
    clock += delta;
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-delta * 3));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-delta * 3));
    scroll.now += (scroll.target - scroll.now) * (still ? 1 : 1 - Math.exp(-delta * 5));
    if (messy) {
      playMess(delta);
      return;
    }
    runCues();
    if (intro) {
      intro.time += delta;
      if (intro.time < PRELUDE.end) playPrelude(intro.time);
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
    if (story && act !== 'play') playStory(delta);
    playOpening(delta);
    const time = intro ? intro.time : INTRO_SECONDS;

    let pose = null;
    if (act === 'finale') pose = { ...FINALE, close: 0, lift: camera.aspect < 1.15 ? 0.13 : 0.2 };
    if (act === 'play') pose = playPose(delta);
    pose = pose || cameraFor();
    placeCamera(intro ? introPose(time, pose) : pose);

    if (act === 'play') {
      desk.place(camera, size, spot);
      dressBuzzer(delta);
    }

    if (!story) show.setMode(MODES[Math.round(placeNow())]);
    const title = isTitle() && opening === Infinity;
    if (still) show.settle(camera.position);
    else show.update(delta, clock, camera.position);
    // From the stage the letters fly up over the board.
    let flight = 1;
    if (intro) flight = rise(time, -1.6, 0.3);
    else if (act !== 'story') flight = act === 'play' ? 1 : 0;
    else if (story) flight = rise(placeNow(), 0.05, 0.85);
    // In a close-up of the board the name waits out of sight above it.
    let near = 0;
    if (intro)
      near =
        rise(time, 0.8, 2) * (1 - rise(time, 7.3, 8.8)) +
        rise(time, 15.4, 17) * (1 - rise(time, 21.4, 22.8));
    else if (act !== 'story') near = act === 'play' ? 1 : 0;
    else if (story) near = clamp01(1.8 - Math.abs(placeNow() - 1.5) * 1.6);
    name.move(flight, clock, smooth(near) * 2.4);
    if (title && clock - glintAt > 7) glintAt = clock;
    name.shine(clock - glintAt);
    lightName(pose);
    light(delta, pose);

    const isWide = camera.aspect > 1.15;
    const inHall = camera.position.z < 5.5;
    // From behind, the board would only be a black bar across the hall.
    show.screen.group.visible = camera.position.z > -2.3;
    // The visitor sits where the audience would be.
    crowd.hall.visible = (isWide || inHall) && act !== 'play';
    if (crowd.hall.visible) crowd.move(clock, mood.joy, arena.lightning.level());
    hall.update(clock, mood.joy, inHall, canvas.height);
  }

  /* ---- Running ---- */

  function loop(now) {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    // A frame's timestamp can be slightly older than the start() that asked for it.
    const raw = Math.max(0, now - last) / 1000;
    last = now;
    if (messy && !messy.isBuilt) return;
    // Getting ready takes some time, which says nothing about the speed.
    if (!messy || messy.time > 0.6) arena.watchSpeed(raw);
    if (messy?.time > 0.1) messy.steps.next();
    // The intro keeps to its time even when a slow device skips frames.
    update(Math.min(raw, intro ? 0.12 : 0.05));
    arena.draw();
  }

  let stillFrame = 0;
  function requestStill() {
    if (!still || stillFrame) return;
    stillFrame = requestAnimationFrame(() => {
      stillFrame = 0;
      update(0.001);
      arena.draw();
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
    if (messy) {
      messy.onDone = () => {};
      leaveMess();
    }
    const done = intro?.onDone;
    if (intro) {
      show.setPrelude(null);
      paint(own.colors, own.effects);
      intro.onCaption?.('');
      if (intro.time < 0) {
        // Skipped while the name was still on the stage.
        opening = Infinity;
        arena.clear();
        cues.length = 0;
      }
    }
    intro = null;
    done?.();
  }

  /* ---- Somebody touches the stage ---- */

  const raycaster = new THREE.Raycaster();
  const cursor = new THREE.Vector2();
  function aimAt(clientX, clientY) {
    cursor.set((clientX / size.width) * 2 - 1, -(clientY / size.height) * 2 + 1);
    raycaster.setFromCamera(cursor, camera);
  }

  function playerAt(clientX, clientY) {
    if (intro || story || placeNow() > 0.6) return -1;
    aimAt(clientX, clientY);
    return show.playerAt(raycaster);
  }

  /** What a visitor of the website points at in the opening: a letter or a team. */
  function targetAt(clientX, clientY) {
    if (!isTitle() || opening < OPENING.bang + 0.6 || still) return null;
    aimAt(clientX, clientY);
    const [letter] = raycaster.intersectObjects(name.meshes);
    if (letter) return { point: letter.point, letter: name.meshes.indexOf(letter.object) };
    const team = show.playerAt(raycaster);
    return team < 0 ? null : { point: show.seats[team].buzzer, team };
  }

  paint(colors, effects);
  show.setPillars(false);
  if (still) show.freeze();
  // The brand face may still be loading; repaint the lettering once it is in.
  document.fonts
    ?.load(`800 64px ${FONT}`, 'Team 0123')
    .then(() => {
      if (disposed) return;
      show.redraw();
      requestStill();
    })
    .catch(() => {});

  return {
    resize(width, height) {
      arena.resize(width, height);
      name.setSize(width / height < 1.15 ? 0.82 : 1);
      requestStill();
    },
    start,
    stop,
    setTheme,
    playerAt,
    buzz: show.buzz,
    playRound: () => show.restart(1.4),
    /** For the app's home page: the lights go on, and then a round is played. */
    playWelcome() {
      isHome = true;
      if (still) return;
      show.restart();
      plan = LIGHTS_ON;
      opening = 0;
      show.setPrelude({
        time: -1,
        chosen: ownPreset(),
        themes: THEME_PRESETS,
        slide: null,
        leave: 0,
      });
    },
    /** Which section the page is at, and how far through it, 0 to 1. */
    setScroll(position, through = 1) {
      const index = Math.min(stops().length - 1, Math.max(0, Math.floor(position)));
      const part = position - index;
      scroll.target = index * 2 + (part > 0 ? 1 + Math.min(1, part) : through);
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
      startMess(() => {
        show.restart(ROUND_START);
        plan = OPENING;
        opening = 0;
        intro = {
          time: -TITLE_FOR,
          pressed: false,
          caption: '',
          theme: trialAt(0, ownPreset()) ?? ownPreset(),
          ...handlers,
        };
        playPrelude(intro.time);
      });
    },
    skipIntro: finishIntro,
    /** Tells the intro's story up to `time`; scrolling calls this instead of playIntro. */
    setStory(time, slide) {
      if (!story) {
        story = { time, target: time, slide: null };
        show.restart();
        show.setPillars(true);
      }
      story.target = time;
      if (slide !== null && story.slide !== null && slide !== story.slide) onMoment('slide');
      story.slide = slide;
      requestStill();
    },
    /**
     * Opens the website's show: first the taped-together mess, and when that has flown
     * apart, in the dark, the lamps, the name, and then everything.
     */
    playOpening() {
      if (still) return;
      plan = OPENING;
      opening = 0;
      startMess(() => {
        // Whoever has scrolled on finds the lights on.
        if (placeNow() <= 0.25) return;
        opening = Infinity;
        arena.fadeIn(0.5);
        onMoment('open');
      });
    },
    /**
     * Opens the show once more, from the dark stage on. Returns false if it is still
     * opening, or can't.
     */
    openAgain() {
      if (still || messy || opening < plan.bang || !isTitle()) return false;
      arena.clear();
      cues.length = 0;
      joyUntil = -9;
      plan = OPENING;
      opening = 0;
      arena.fadeIn(0.35);
      return true;
    },
    /**
     * Which part of the website is on the stage: its 'story', the round to 'play', or the
     * 'finale', with the whole cast back for a bow.
     */
    setAct(next) {
      if (next === act) return;
      act = next;
      arena.clear();
      cues.length = 0;
      joyUntil = -9;
      scroll.now = scroll.target;
      desk.group.visible = act === 'play';
      show.setLive(act === 'play' ? round : null);
      requestStill();
      if (still || act === 'story') return;
      arena.fadeIn(0.5);
      if (act === 'finale') cue(0.45, bang);
    },
    /** What the page says about the visitor's round. See `setLive` in quizShow.js. */
    setRound(next) {
      const isNew = next.step !== round?.step;
      const isFirst = !round;
      round = { ...next, at: isNew ? clock : round.at };
      if (act !== 'play') return;
      show.setLive(round);
      if (isNew && !isFirst && !still) answerRound(round);
      requestStill();
    },
    /** Where on the window the visitor's button is: its middle and its width, in pixels. */
    setSpot(x, y, width) {
      Object.assign(spot, { x, y, width });
    },
    /** The visitor's finger goes down on the buzzer, or lets go of it. */
    pressBuzzer(isDown) {
      buzzer.press(isDown ? 1 : 0);
    },
    /** True if there is something to press at this point of the page. */
    canPress: (clientX, clientY) => Boolean(targetAt(clientX, clientY)),
    /** The visitor presses a letter or a team: lightning, right there. */
    press(clientX, clientY) {
      const target = targetAt(clientX, clientY);
      if (!target) return false;
      arena.strike(target.point);
      nameFlash = clock;
      show.cheer();
      joyUntil = clock + 1.8;
      onMoment('zap', target.team);
      return true;
    },
    /** Letters the show in another font as soon as that has loaded. */
    async setFont(font) {
      await document.fonts?.load(`700 64px ${font}`).catch(() => {});
      if (disposed) return;
      show.setFont(font);
      requestStill();
    },
    dispose() {
      disposed = true;
      stop();
      cancelAnimationFrame(stillFrame);
      mess?.dispose();
      arena.dispose();
    },
  };
}
