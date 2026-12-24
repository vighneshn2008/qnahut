import * as THREE from 'three';
import { createComet } from './comet.js';

/**
 * What goes off at the big moments of a quiz: a buzz, a right or a wrong answer, a new
 * round, the scores and the winners. The stage says when, and this says how.
 */

const SIDES = [-1, 1];
// Wrong is red, whatever the theme.
const WRONG = new THREE.Color('#ff3648');
// How long the comet flies before it hits the board.
const FLIGHT = 0.62;
// For a close-up the other teams sink into the stage. Nothing burns before they are gone.
const GONE = 0.3;

/**
 * Each moment has one colour, for its glow, its rings and the light on the floor: the
 * theme's main one, or its green for whatever is right.
 *
 * `cue(wait, action)` does something a little later, `jolt(power)` shakes the page,
 * `ground` is how high the stage is, and `hall` knows how wide the row of teams is, how
 * far back its last desk stands, and how high.
 *
 * Fire, sparks and smoke only ever come up beside the teams or behind them all, so that
 * nobody is ever seen in the flames.
 */
export function createMoments({ arena, board, cue, jolt, ground, hall }) {
  const { palette, floor, flames, sparks, burst, confetti, fireworks } = arena;
  const comet = createComet(arena);
  const spot = new THREE.Vector3();
  const from = new THREE.Vector3();

  const fog = (x, y, z, options) =>
    flames.fire(x, y, z, { tall: 4.4, seconds: 1.3, cold: true, ...options });

  /** Rockets behind the set that open one after another, at these `[across, up]`. */
  function rockets(x, z, places, { wide = 4.4, every = 0.17, wait = 0, color = 'primary' } = {}) {
    places.forEach(([across, up], i) =>
      fireworks.launch(x + across, up, z, {
        wide,
        wait: wait + i * every,
        color: i % 3 === 2 ? 'text' : color,
      }),
    );
  }

  /** Light that bursts out behind a team, near and far. */
  function glow(x, y, z, color, size) {
    burst.flash(x, y, z, color, size * 0.5);
    burst.flash(x, y, z - 0.6, color, size);
  }

  /** Picks the next of these every time, so that no two in a row are the same. */
  function inTurn(actions) {
    let next = 0;
    return (...args) => {
      const action = actions[next % actions.length];
      next += 1;
      action(...args);
    };
  }

  /* ---- A buzz ---- */

  /** The first one, up close: three bolts, a shockwave, and a wall of fire on both sides. */
  function struck({ x, y, z }, buzzer) {
    arena.strike(buzzer);
    jolt(1.7);
    glow(x, y + 1.7, z - 1.9, palette.primary, 36);
    floor.wave(x, z, palette.primary, { power: 1, speed: 13, life: 1.6 });
    for (const side of SIDES) {
      arena.bolt(x + side * 2.2, y, z - 1.4, { wait: side < 0 ? 0.1 : 0.22 });
      sparks.light(x + side * 1.2, y, z - 0.7, { seconds: 0.9, speed: 9, wide: 0.22 });
      flames.fire(x + side * 1.5, y, z - 1.1, { tall: 4.4, seconds: 1.4, wait: GONE });
      flames.fire(x + side * 2.6, y, z - 1.7, { tall: 5.6, seconds: 1.4, wait: GONE + 0.2 });
    }
  }

  /** The question goes on to this team: light, but no thunder. */
  function handed({ x, y, z }) {
    floor.wave(x, z, palette.primary, { power: 0.8, speed: 8, life: 1.7 });
    burst.flash(x, y + 1.7, z - 1.9, palette.primary, 16);
    for (const side of SIDES) fog(x + side * 1.5, y, z - 1, { tall: 3.4, wait: GONE });
  }

  /* ---- Right and wrong ---- */

  const cheers = inTurn([
    // Fog cannons, and rockets behind them.
    (x, y, z) => {
      for (const side of SIDES) {
        fog(x + side * 1.45, y, z - 0.9);
        fog(x + side * 2.5, y, z - 1.4, { tall: 5.4, wait: 0.16 });
      }
      const places = [
        [-2.3, y + 3.3],
        [1.8, y + 4.1],
        [-0.4, y + 4.5],
        [3.9, y + 3.5],
        [6, y + 4.2],
      ];
      rockets(x, z - 6, places, { color: 'success' });
    },
    // Fire that runs outwards.
    (x, y, z) => {
      for (const side of SIDES)
        [1.5, 2.5, 3.6].forEach((out, i) =>
          flames.fire(x + side * out, y, z - 1.1 - i * 0.4, {
            tall: 4.2 + i * 0.8,
            seconds: 1.3,
            wait: i * 0.15,
          }),
        );
      const places = [
        [-1.8, y + 4.2],
        [2.6, y + 4.4],
        [5.2, y + 3.7],
      ];
      rockets(x, z - 6, places, { wait: 0.3, color: 'success' });
    },
    // Green lightning into the stage, and fountains where it hits.
    (x, y, z) => {
      for (const side of SIDES) {
        const wait = side < 0 ? 0 : 0.16;
        arena.bolt(x + side * 1.9, y, z - 1.2, { wait, power: 1, color: palette.success });
        sparks.light(x + side * 1.9, y, z - 1.2, { seconds: 1.5, speed: 10, wide: 0.2 });
        sparks.light(x + side * 1.2, y, z - 0.6, { seconds: 1.1, speed: 7.5, wide: 0.14 });
        fog(x + side * 2.8, y, z - 1.8, { wait: 0.2 });
      }
    },
  ]);

  /** A right answer, with the team up close. */
  function right({ x, y, z }) {
    glow(x, y + 1.7, z - 1.8, palette.success, 36);
    floor.wave(x, z, palette.success, { power: 1, speed: 10, life: 1.9 });
    arena.flashWall();
    jolt(1.1);
    for (const side of SIDES)
      confetti.burst(x + side * 2, y, z + 0.3, { part: 0.17, lean: side * -0.16, wide: 0.7 });
    cheers(x, y, z);
  }

  /** Six jets behind all the teams, that run along the row away from `x`. */
  function alongRow(x, jet) {
    const half = hall.width() / 2 + 0.6;
    for (let i = 0; i < 6; i += 1) {
      const at = -half + (i * half) / 2.5;
      jet(at, hall.top(), hall.back() - 1.7, Math.abs(at - x) * 0.09);
    }
  }
  const rowCheers = inTurn([
    (x) =>
      alongRow(x, (at, y, z, wait) => flames.fire(at, y, z, { tall: 3.8, seconds: 1.2, wait })),
    (x) => alongRow(x, (at, y, z, wait) => fog(at, y, z, { wait })),
  ]);

  /**
   * A right answer while there is something to read: nothing flies in front of the board.
   * `isQuick`: the next answer follows at once, so nothing shakes or burns.
   */
  function rightInRow({ x, y, z }, isQuick) {
    burst.flash(x, y + 1.7, z - 1.6, palette.success, 17);
    floor.wave(x, z, palette.success, { power: 0.9, speed: 8, life: 1.9 });
    for (const side of SIDES)
      confetti.burst(x + side * 1.2, y + 0.7, z - 0.3, {
        power: 0.42,
        part: 0.12,
        lean: side * 0.12,
      });
    if (isQuick) return;
    jolt(0.6);
    confetti.burst(x, 2.4, -4.6, { power: 0.9, part: 0.2, wide: 1.6 });
    rowCheers(x);
  }

  /** A wrong answer: the power fails, and smoke comes out of the team's buzzer. */
  function wrong({ x, y, z }, isQuick) {
    board.flash(WRONG);
    fog(x, y, z, { tall: 1.7, seconds: 1.7 });
    if (isQuick) return;
    arena.cutPower();
    jolt(0.9);
    sparks.light(x, y, z, { seconds: 0.25, speed: 3.4, wide: 0.9, life: 0.7 });
    if (!board.on) return;
    // A short circuit at the foot of the board.
    for (const side of SIDES) {
      board.at(side * 0.97, -0.96, spot);
      sparks.light(spot.x, spot.y, spot.z, { seconds: 0.55, speed: 2.4, wide: 0.9, life: 1 });
    }
  }

  /** The answer comes up: light bursts out behind the board. */
  function answer() {
    floor.wave(0, 1.2, palette.success, { power: 0.8, speed: 9, life: 1.8 });
    board.at(0, 0, spot);
    burst.flash(spot.x, spot.y, spot.z - 0.8, palette.success, 40);
    jolt(0.5);
    const out = hall.width() / 2 + 0.7;
    for (const side of SIDES) fog(side * out, ground, hall.back() - 1, { tall: 3.8 });
  }

  /** Nobody knew it in time. */
  function timeUp() {
    board.flash(WRONG);
    floor.wave(0, 0, WRONG, { power: 0.8, speed: 10, life: 1.6 });
    arena.flashWall(0.8);
    jolt(1.2);
  }

  /* ---- A new round ---- */

  /** What every opening has as the name of the round lands. */
  function landing(power) {
    board.at(0, 0, spot);
    arena.flashWall(power);
    glow(spot.x, spot.y, spot.z - 0.8, palette.primary, 46);
    floor.wave(0, 1, palette.primary, { power: 1, speed: 10, life: 2 });
    floor.wave(0, 1, palette.primary, { power: 0.7, speed: 6, life: 2.2 });
    jolt(1.6 * power);
  }

  const out = () => hall.width() / 2 + 0.7;

  /** How a round can open. Each gets the seconds until its name lands, see `round` in sound.js. */
  const openings = [
    // A storm: lightning comes down on both sides of the board.
    (lands) =>
      cue(lands, () => {
        landing(1);
        for (const side of SIDES) {
          const x = side * out();
          arena.bolt(x, ground, -1, { wait: side < 0 ? 0 : 0.12, power: 1 });
          arena.bolt(x * 0.72, ground, -2, { wait: side < 0 ? 0.3 : 0.42, power: 0.7 });
          flames.fire(x, ground, -1, { tall: 5.4, seconds: 1.6, wait: 0.06 });
          sparks.light(x, ground, -0.8, { seconds: 1.3, speed: 9, wide: 0.3 });
          fog(x * 0.6, hall.top(), hall.back() - 1.8, { tall: 3.6, wait: 0.2 });
        }
      }),
    // A comet crosses the hall and hits the board.
    (lands) => {
      cue(lands - FLIGHT, () => comet.fly(from.set(13, 12, 2), board.at(0, 0, spot), FLIGHT));
      cue(lands, () => {
        landing(1.4);
        sparks.light(spot.x, spot.y, spot.z + 0.2, { seconds: 0.1, speed: 9, wide: 1.4, life: 1 });
        const half = out();
        for (const side of SIDES)
          [1, 0.6, 0.25].forEach((part, i) =>
            flames.fire(side * half * part, hall.top(), hall.back() - 1.8, {
              tall: 4.6 - i * 0.6,
              seconds: 1.4,
              wait: (2 - i) * 0.1,
            }),
          );
      });
    },
    // A wall of fire closes in from both sides.
    (lands) => {
      const half = out();
      for (const side of SIDES)
        for (let i = 0; i < 6; i += 1)
          flames.fire(side * half * (1 - i / 5.6), hall.top(), hall.back() - 1.8, {
            tall: 4 + i * 0.35,
            seconds: 1.5,
            wait: 0.16 + (i * (lands - 0.26)) / 5,
          });
      cue(lands, () => {
        landing(1.1);
        for (const side of SIDES)
          sparks.light(side * half, ground, -0.8, { seconds: 1.6, speed: 10, wide: 0.24 });
      });
    },
  ];
  const openRound = (kind, lands) => openings[kind % openings.length](lands);

  /* ---- Meeting the teams ---- */

  const hellos = inTurn([
    (x, y, z) => {
      for (const side of SIDES) {
        // The one on the right stays clear of the team's name.
        flames.fire(x + side * (side < 0 ? 1.45 : 1.1), y, z - 1.4, { tall: 3.6, seconds: 1.3 });
        flames.fire(x + side * 2.4, y, z - 1.9, { tall: 4.8, seconds: 1.3, wait: 0.16 });
        sparks.light(x + side * 1.05, y, z - 0.9, { seconds: 1.5, speed: 7.6, wide: 0.13 });
      }
    },
    (x, y, z) => {
      for (const side of SIDES) fog(x + side * (side < 0 ? 1.45 : 1.15), y, z - 1.2);
      const places = [
        [-2.2, y + 3.4],
        [1.6, y + 4.2],
        [-0.5, y + 4.6],
        [4.4, y + 3.8],
      ];
      rockets(x, z - 6, places);
    },
    (x, y, z) => {
      for (const side of SIDES) {
        const wait = side < 0 ? 0 : 0.14;
        arena.bolt(x + side * 1.8, y, z - 1.5, { wait, power: 1 });
        sparks.light(x + side * 1.8, y, z - 1.5, { seconds: 1.3, speed: 9, wide: 0.2 });
        fog(x + side * 2.5, y, z - 1.9, { wait: 0.2, tall: 3.8 });
      }
    },
  ]);

  /** Before the first team: rockets and fog around the title. */
  function welcome() {
    const half = out();
    jolt(0.9);
    floor.wave(0, 0, palette.primary, { power: 1, speed: 9, life: 2 });
    for (const side of SIDES) {
      fog(side * half, ground, hall.back() - 1, { tall: 5.4, seconds: 1.6 });
      sparks.light(side * half * 0.8, hall.top(), hall.back() - 1.2, { seconds: 1.6, speed: 9 });
    }
    const places = [
      [-5.4, 5.6],
      [5.6, 6],
      [-2.4, 7],
      [2.8, 6.9],
    ];
    rockets(0, -6.4, places, { wide: 5.6 });
  }

  /** Everybody has been introduced. The whole set goes off at once. */
  function salute() {
    const half = out();
    jolt(1.7);
    floor.wave(0, 0, palette.primary, { power: 1, speed: 10, life: 2 });
    floor.wave(0, 0, palette.primary, { power: 0.8, speed: 6, life: 2.2 });
    glow(0, 2.4, hall.back() - 2.4, palette.primary, 46);
    alongRow(0, (at, y, z, wait) => flames.fire(at, y, z, { tall: 5, seconds: 1.5, wait }));
    for (const side of SIDES) {
      arena.bolt(side * half, ground, -1, { wait: side < 0 ? 0 : 0.12, power: 1 });
      confetti.burst(side * half, 0.8, 0.4, { power: 1.15, part: 0.3, lean: side * -0.06 });
      sparks.light(side * half * 0.94, ground, -0.8, { seconds: 2, speed: 10, wide: 0.2 });
    }
    const places = [
      [-4.4, 6],
      [4.6, 6.4],
      [-6.8, 7],
      [2.2, 7.3],
      [-1.8, 7.4],
      [7, 6.4],
    ];
    rockets(0, -6.4, places, { wide: 6, wait: 0.2 });
  }

  /** A team in the spotlight for the first time. */
  function present({ x, y, z }) {
    glow(x, y + 1.9, z - 1.7, palette.primary, 30);
    floor.wave(x, z, palette.primary, { power: 0.9, speed: 7, life: 1.8 });
    jolt(0.8);
    hellos(x, y, z);
  }

  /** A team that has just taken its seat in the lobby. */
  function seated({ x, y, z }) {
    floor.wave(x, z, palette.primary, { power: 0.7, speed: 7, life: 1.7 });
    burst.flash(x, y + 1.5, z - 1.4, palette.primary, 9);
    sparks.light(x, y + 1.2, z, { seconds: 0.2, speed: 6, wide: 0.5, life: 0.9 });
    for (const side of SIDES) fog(x + side * 1.05, y, z - 0.7, { tall: 2.4, seconds: 1 });
  }

  /* ---- Scores ---- */

  /** The pillar of a team starts to grow. */
  function launch({ x, z }) {
    for (const side of SIDES) fog(x + side * 0.95, ground, z - 0.2, { tall: 2.4, seconds: 1 });
  }

  /** It is as high as it gets. The best team's sets off everything. */
  function arrive({ x, y, z }, isFirst) {
    floor.wave(x, z, palette.primary, { power: isFirst ? 1 : 0.45, speed: 8, life: 1.8 });
    jolt(isFirst ? 1.3 : 0.25);
    if (!isFirst) return;
    const top = y + 1.4;
    arena.flashWall();
    glow(x, top, z - 1.4, palette.primary, 32);
    for (const side of SIDES) {
      arena.bolt(x + side * 1.5, ground, z - 0.9, { wait: side < 0 ? 0 : 0.12, power: 1 });
      sparks.light(x + side * 1.15, ground, z, { seconds: 2, speed: 10, wide: 0.12 });
      flames.fire(x + side * 1.5, ground, z - 0.9, { tall: 5.4, seconds: 1.6, wait: 0.08 });
      confetti.burst(x + side * 1.6, 0.6, z + 0.6, { power: 1.05, part: 0.16, lean: side * -0.06 });
    }
    const places = [
      [-1.4, 5.6],
      [2.6, 6.2],
      [6, 5.4],
      [0.6, 6.8],
      [4.2, 6.6],
    ];
    rockets(x, -6.4, places, { wide: 5.4, wait: 0.25 });
  }

  /* ---- Winners ---- */

  /** One more round of fire, rockets and confetti for the winners, a new one every time. */
  function encore(turn) {
    const places = [0, 1, 2].map((i) => {
      const side = (turn + i) % 2 ? 1 : -1;
      return [side * (2.4 + ((turn * 1.7 + i * 2.3) % 4.8)), 5.4 + ((turn * 1.3 + i * 1.9) % 2.8)];
    });
    rockets(0, -6.4, places, { wide: 6.4, every: 0.3 });
    for (const side of SIDES) {
      if (turn % 2) fog(side * 4.6, ground, -1, { tall: 5.4 });
      else flames.fire(side * 4.6, ground, -1, { tall: 6, seconds: 1.4 });
      confetti.burst(side * 5, 1, 0.4, { power: 1.2, part: 0.2, lean: side * -0.04 });
    }
  }

  /** A team comes up onto its step: `place` 3, 2 and then 1. */
  function crown({ x, height }, place) {
    const isFirst = place === 1;
    const top = height + 1.9;
    floor.wave(x, 0, palette.primary, { power: 1, speed: 8, life: 2 });
    glow(x, top, -1.8, palette.primary, isFirst ? 44 : 25);
    arena.flashWall(isFirst ? 1.6 : 0.8);
    jolt([2.4, 1.3, 0.9][place - 1]);
    for (const side of SIDES) {
      // From both sides, never through the name that has just come up in the middle.
      const reach = isFirst ? 5 : 2.7;
      confetti.burst(x + side * reach, isFirst ? 1 : height + 0.4, -0.2, {
        power: isFirst ? 1.15 : 0.75,
        part: isFirst ? 0.3 : 0.18,
        lean: side * (isFirst ? -0.04 : 0.02),
      });
      if (place === 3) fog(x + side * 1.7, ground, -0.9, { tall: 3.8 });
      if (place === 2) {
        flames.fire(x + side * 1.75, ground, -1.4, { tall: 4.2, seconds: 1.5 });
        arena.bolt(x + side * 2.2, ground, -1.6, { wait: side < 0 ? 0 : 0.14 });
      }
    }
    if (!isFirst) return;
    // Lightning into the cup, and a ring of fire around the podium.
    arena.strike(spot.set(0, height + 2.7, 0));
    for (const side of SIDES) {
      arena.bolt(side * 4.7, ground, -1.2, { wait: side < 0 ? 0.12 : 0.24, power: 1 });
      [1.7, 4.4, 5.5].forEach((reach, i) =>
        flames.fire(side * reach, ground, -1.6 + i * 0.3, {
          tall: 5.8 - i * 0.4,
          seconds: 2,
          wait: i * 0.16,
        }),
      );
      sparks.light(side * 4.7, ground, -0.6, { seconds: 6, speed: 10.5, wide: 0.12 });
    }
    const places = [
      [-4.6, 6],
      [4.8, 6.4],
      [-6.6, 7.2],
      [2.8, 7.4],
      [-2.9, 7.6],
      [6.8, 6.8],
    ];
    rockets(0, -6.4, places, { wide: 6.6, every: 0.24 });
    for (let i = 0; i < 7; i += 1) cue(2 + i * 1.7, () => encore(i));
  }

  /* ---- On a team's own phone ---- */

  /** It has just joined. */
  function greet({ x, y, z }) {
    burst.flash(x, y + 1.7, z - 1.6, palette.primary, 9);
    floor.wave(x, z, palette.primary, { power: 0.7, speed: 7, life: 1.7 });
    for (const side of SIDES)
      sparks.light(x + side * 1.3, y, z - 0.6, { seconds: 1.1, speed: 6.4, wide: 0.12 });
  }

  /** It has pressed: everything at once, before it is known who was first. */
  function slam({ x, y, z }, buzzer) {
    arena.strike(buzzer);
    arena.shake(1.8);
    burst.flash(x, y + 1.6, z - 1.8, palette.primary, 16);
    for (const side of SIDES) {
      flames.fire(x + side * 1.4, y, z - 1, { tall: 5, seconds: 1.4 });
      sparks.light(x + side * 1.25, y, z - 0.4, { seconds: 1, speed: 9, wide: 0.2 });
    }
  }

  /** And it was the first of all. */
  function triumph({ x, y, z }) {
    burst.flash(x, y + 1.8, z - 2, palette.success, 24);
    floor.wave(x, z, palette.success, { power: 1, speed: 8, life: 2.2 });
    const places = [0, 1, 2, 3, 4].map((i) => {
      const side = i % 2 ? 1 : -1;
      return [side * (0.9 + (i % 3) * 0.6), 3.3 + (i % 3) * 0.7];
    });
    rockets(x, z - 4, places, { wide: 3.6, every: 0.22, color: 'success' });
    cue(0.55, () => {
      for (const side of SIDES) flames.fire(x + side * 1.8, y, z - 1.6, { tall: 6, seconds: 1.5 });
    });
  }

  return {
    struck,
    handed,
    right,
    rightInRow,
    wrong,
    answer,
    timeUp,
    openRound,
    welcome,
    salute,
    present,
    seated,
    launch,
    arrive,
    crown,
    greet,
    slam,
    triumph,
    update: comet.update,
    clear: comet.clear,
  };
}
