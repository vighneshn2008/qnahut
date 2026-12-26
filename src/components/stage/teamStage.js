import * as THREE from 'three';
import { signed } from '../../utils/format.js';
import { membersOf } from '../../utils/quizFactory.js';
import { shakePage } from '../../utils/shake.js';
import { glowOf } from '../../utils/theme.js';
import { createArena } from './arena.js';
import { createCrowd } from './crowd.js';
import { createLedBoard } from './ledBoard.js';
import { createMoments } from './moments.js';
import { createPodium } from './podium.js';
import { createSeats } from './seats.js';
import { createRiser, createStage } from './setPieces.js';
import { clamp01, smooth } from './shapes.js';
import { PILLAR_GROWS, pillarStarts, ROUND_LANDS } from './timing.js';
import { FONT } from './type.js';

/**
 * The live set behind a running quiz: every real team at its desk, reacting to
 * buzzes and scores as they happen.
 *
 * `setView` picks what the set is doing:
 *   play      teams at their desks along the bottom, the page's board above
 *   lobby     the same, but players only come once their phone has joined
 *   round     a new round opens: dark, searchlights, and then its name lands
 *   intro     the camera visits one team at a time (`setFocus`)
 *   tables    empty desks with numbers, until a team is given one of them
 *   scores    desks rise on pillars of light, best team on the left
 *   ceremony  a podium for the top three, revealed with `reveal(place)`
 */

const FLOOR = 0.26;
// How far apart the desks stand: a few teams have the whole stage to themselves.
const spacingFor = (count) => (count < 4 ? 3 : count < 6 ? 2.6 : 2.3);
// A row holds nine teams. More of them sit in rows, each this much higher and further back.
const UP = 2.15;
const BACK = 2.3;
// Deep enough for a desk and its players to be gone.
const SUNK = 2.9;
const rowsFor = (count) => (count < 10 ? 1 : count < 25 ? 2 : 3);
// On a phone the top bar and the team's name are written over so many pixels of the set.
const NAME_ROOM = 118;

export function createTeamStage(canvas, { colors, effects, compact = false, still = false }) {
  const ground = { width: 6.4, depth: 3.4 };
  const arena = createArena(canvas, {
    compact,
    still,
    groundAt: (x, z) => (Math.hypot(x / ground.width, (z + 0.2) / ground.depth) < 1 ? 0.27 : 0.01),
  });
  const { scene, camera, size, palette, floor, key, backdrop } = arena;
  const base = createStage(arena, { width: ground.width, depth: ground.depth, height: FLOOR });
  base.group.position.z = -0.2;
  const risers = [1, 2].map(() => ({ ...createRiser(arena), sunk: 0, placed: false }));
  const { figures, ...players } = createSeats(arena);
  const board = createLedBoard(arena);
  const podium = createPodium(arena, { ...players, figures }, FLOOR);
  const crowd = createCrowd(
    arena,
    Array.from({ length: 28 }, (_, i) => {
      const row = i < 14 ? 0 : 1;
      const x = ((i % 14) - 6.5 + row * 0.5) * 1.14 + Math.sin(i * 7.3) * 0.14;
      return {
        x,
        y: 0.1 + row * 0.2 + Math.sin(i * 3.7) * 0.07,
        z: 5.3 + row * 1.25 - x * x * 0.01,
        size: 1 + Math.sin(i * 5.1) * 0.06,
        phase: i * 2.4,
      };
    }),
  );

  crowd.hall.visible = false;

  /* ---- State ---- */
  let teams = [];
  const seats = new Map();
  let view = 'play';
  let act = '';
  let share = 0.4;
  // Whether the desks are on the stage, or a question has the screen to itself.
  let hasTables = true;
  let focusId = null;
  // The team that a question goes on to, until the screen turns to it.
  let heirId = null;
  let clock = 0;
  let viewTime = 0;
  const focus = { seat: null, time: 0 };
  // How far the camera has come in, from 0, the whole row, to 1, one team.
  let near = 0;
  const applause = { until: -99, x: 0 };
  const arrival = { seat: null, at: -99 };
  const spot = { x: 0, z: 0 };
  let shown = null;
  let last = 0;
  let frame = 0;
  let running = false;
  let disposed = false;
  let stillFrame = 0;
  let settling = 0;
  // When the light bursts out behind an answer, or null.
  let answerAt = null;
  // Nothing goes off on a set that stands still, or that is not to be seen.
  const isLive = () => !still && running;

  /* Things that happen a little later, unless something else begins first. */
  const cues = [];
  const cue = (wait, action) => !still && cues.push({ at: clock + wait, action });
  function runCues() {
    for (const { action } of cues.filter(({ at }) => at <= clock)) action();
    const waiting = cues.filter(({ at }) => at > clock);
    cues.splice(0, cues.length, ...waiting);
  }

  // The big screen shakes with the words on it, and never tilts them. A phone only shakes
  // its set.
  const page = canvas.closest('.show');
  const jolt = (power) => {
    if (!page) arena.shake(power);
    else if (arena.isOn('shake'))
      shakePage(page, Math.min(3, power * arena.energy()), { grow: 0.035, tilt: 0 });
  };

  /** Where a team sits, also while its desk is still on the way up out of the stage. */
  const homeOf = ({ group: { position }, sunk }) => position.clone().setY(position.y + sunk * SUNK);
  /** Whether the players are behind their desk yet. */
  const isHere = (team) => {
    if (view === 'lobby') return Boolean(team.connected);
    return view !== 'tables' || team.hasTable;
  };
  const rankOf = (team) => 1 + teams.filter((other) => other.score > team.score).length;
  const ranked = () => [...teams].sort((a, b) => b.score - a.score);
  const easeOf = (delta) => (rate) => (still ? 1 : 1 - Math.exp(-delta * rate));

  /* ---- Where everybody sits ---- */

  const rows = () => (view === 'scores' ? 1 : rowsFor(teams.length));
  const across = () => Math.max(1, Math.ceil(teams.length / rows()));
  const spacing = () => spacingFor(across());
  const rowWidth = () => Math.max(3, across()) * spacing();

  function placeFor(index) {
    const wide = across();
    const row = Math.floor(index / wide);
    const inRow = Math.min(wide, teams.length - row * wide);
    const x = ((index % wide) - (inRow - 1) / 2) * spacing();
    // The ends of a row turn in towards the camera.
    const bend = view === 'scores' ? 0 : Math.min(0.05, 0.8 / (wide * spacing()));
    const forward = rows() === 1 ? x * x * bend * 0.3 : 0;
    return { x, y: FLOOR + row * UP, z: forward - row * BACK, turn: -x * bend, row };
  }

  function layGround() {
    const ceremony = view === 'ceremony';
    const deep = rows() - 1;
    ground.width = ceremony ? 6 : rowWidth() / 2 + 1.9;
    ground.depth = ceremony ? 3.5 : 3.4 + deep * 1.2;
    base.resize(ground.width, ground.depth);
    floor.setStage({ z: -0.2, ...ground, height: FLOOR, rings: 6 });
    risers.forEach((riser, i) => {
      riser.group.visible = !ceremony && i < deep;
      if (!riser.group.visible) return;
      riser.set({ width: rowWidth() + 0.9, height: FLOOR + (i + 1) * UP, z: -(i + 1) * BACK });
    });
  }

  const moments = createMoments({
    arena,
    board,
    cue,
    jolt,
    ground: FLOOR,
    hall: {
      width: rowWidth,
      back: () => (1 - rows()) * BACK,
      top: () => FLOOR + (hasTables ? rows() - 1 : 0) * UP,
    },
  });

  /* ---- The camera ---- */

  /** Distance at which something this wide and tall fits the part of the screen it gets. */
  function distanceFor(width, height, part = 1) {
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return Math.max(width / (2 * half * camera.aspect), height / (2 * half * part));
  }

  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();

  /**
   * Where the camera should be. `drop` moves the subject down the screen and `side` to
   * the right, in parts of the screen; `rate` is how fast the camera gets there.
   */
  function wantedShot() {
    const isWide = camera.aspect > 1.15;
    if (view === 'ceremony') {
      const step = podium.steps[podium.revealed - 1];
      if (step && clock - shown.at < 3.2) {
        eye.set(step.x * 0.7, step.height + 1.5, distanceFor(5.4, 5.7 + step.height * 0.7));
        look.set(step.x, 1.55 + step.height * 0.66, 0);
        return { drop: 0.11, side: 0, roll: 0, rate: 3.4 };
      }
      const far = distanceFor(10.4, 8.2);
      // It creeps closer while everybody waits, and circles the winners after.
      const wait = podium.revealed > 1 ? clamp01((clock - (shown?.at ?? clock)) / 6) : 0;
      eye.set(still ? 0 : Math.sin(clock * 0.2) * 2.2, 2.5, far * (1 - wait * 0.06));
      look.set(0, 2.75, 0);
      return { drop: 0.13, side: 0, roll: 0, rate: 2 };
    }
    if (view === 'scores') {
      const far = distanceFor(rowWidth() + 0.9, 6.1, 0.84) + 0.6;
      // Many teams leave room above and below: keep them in the lower middle then.
      const seen = far * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const foot = Math.min(0.88, 0.6 + 3.05 / seen);
      eye.set(0, 2.6, far);
      look.set(0, 2.55, 0);
      return { drop: foot - 0.5 - 2.55 / seen, side: 0, roll: 0, rate: 2.6 };
    }
    if (focus.seat) {
      // Low and close, with the team on the left and room for its name on the right.
      const push = still ? 0.5 : smooth(clamp01(focus.time / 5));
      if (isWide) {
        eye.set(0.95 - push * 0.4, 1.2, 5.75 - push * 0.55);
        look.set(0.12, 1.6, 0);
      } else {
        eye.set(0.5 - push * 0.3, 1.5, distanceFor(2.6, 4.4) * (1 - push * 0.08));
        look.set(0, 1.25, 0);
      }
      focus.seat.group.updateWorldMatrix(true, false);
      for (const at of [eye, look]) focus.seat.group.localToWorld(at).y += focus.seat.sunk * SUNK;
      const rate = view === 'intro' ? 4.4 : 7;
      return isWide
        ? { drop: 0.01, side: -0.2, roll: 0.035, rate }
        : { drop: -0.08, side: 0, roll: 0.02, rate };
    }
    if (view === 'solo') {
      // A single team, on its own phone, in the room that its name leaves.
      const from = Math.min(0.5, NAME_ROOM / size.height);
      eye.set(0.5, 1.95, distanceFor(2.7, 3, 0.94 - from));
      look.set(0, 1.3, 0);
      return { drop: (from + 0.94) / 2 - 0.5, side: 0, roll: 0, rate: 3 };
    }
    const deep = rows() - 1;
    const tall = 3.15 + deep * UP;
    const middle = 1.42 + (deep * UP) / 2;
    // The ends of a long row come towards the camera, so step back by as much.
    const reach = placeFor(across() - 1).z;
    // Without the desks only the floor stays in sight, below the question.
    const part = hasTables ? share : 0.42;
    eye.set(0, 3 + deep * 1.7, distanceFor(rowWidth() + 0.4, tall, part) + Math.max(0, reach));
    look.set(0, middle, 0);
    return { drop: hasTables ? 0.5 - share / 2 : 0.4, side: 0, roll: 0, rate: 3 };
  }

  let shot = null;
  function moveCamera(delta) {
    const want = wantedShot();
    const goal = [...eye.toArray(), ...look.toArray(), want.drop, want.side, want.roll];
    const ease = shot ? easeOf(delta)(want.rate) : 1;
    shot = shot ? shot.map((value, i) => value + (goal[i] - value) * ease) : goal;
    const sway = still ? 0 : Math.sin(clock * 0.22) * 0.2 * (1 - near);
    camera.position.set(shot[0] + sway, shot[1], shot[2]);
    const { width: w, height: h } = size;
    camera.setViewOffset(w, h, -shot[7] * w, -shot[6] * h, w, h);
    camera.lookAt(shot[3], shot[4], shot[5]);
    camera.rotateZ(shot[8]);
    camera.updateMatrixWorld();
  }

  /* ---- The teams ---- */

  /** What a team is doing, since when, and whether something goes on beside it. */
  function moodOf(team, seat, leads) {
    const passed = (at) => clock - at;
    if (passed(seat.joyAt) < 3) return { mood: 'cheer', since: passed(seat.joyAt) };
    if (passed(seat.cameAt) < 2.2) return { mood: 'cheer', since: passed(seat.cameAt) };
    if (view === 'intro' && focus.seat === seat) return { mood: 'cheer', since: focus.time };
    if (view === 'round' && !still && viewTime > ROUND_LANDS && viewTime < ROUND_LANDS + 2.6)
      return { mood: 'cheer', since: viewTime - ROUND_LANDS };
    if (leads && still) return { mood: 'cheer', since: 1 };
    if (leads && viewTime > 1.7) return { mood: 'cheer', since: viewTime - 1.7 };
    if (passed(seat.sadAt) < 2.4) return { mood: 'sad', since: passed(seat.sadAt) };
    if (team.buzzed || passed(seat.buzzAt) < 0.5)
      return { mood: 'buzz', since: passed(seat.buzzAt) };
    if (clock < applause.until)
      return { mood: 'clap', toward: Math.sign(applause.x - seat.group.position.x) };
    if (focus.seat && near > 0.3)
      return { toward: Math.sign(focus.seat.group.position.x - seat.group.position.x) };
    return {};
  }

  const waitFor = (place) => pillarStarts(place, teams.length);

  function moveTeams(delta) {
    const ease = easeOf(delta);
    const scores = view === 'scores';
    const order = scores ? ranked() : teams;
    const points = teams.map((team) => Number(team.score) || 0);
    const least = Math.min(...points);
    const span = Math.max(...points) - least;
    const inUse = new Set();

    teams.forEach((team, i) => {
      const seat = seats.get(team.id);
      const place = order.indexOf(team);
      const { x, y, z, turn, row } = placeFor(place);
      const { position, rotation } = seat.group;
      const step = seat.placed ? ease(3.2) : 1;
      position.x += (x - position.x) * step;
      position.z += (z - position.z) * step;
      rotation.y += (turn - rotation.y) * step;

      // The pillars wait a moment, then grow from last place to first.
      const part = span ? (points[i] - least) / span : 0;
      const grown = still ? 1 : smooth(clamp01((viewTime - waitFor(place)) / 0.55));
      const goal = scores ? (0.25 + part * 2.15) * grown : 0;
      seat.lift += (goal - seat.lift) * ease(5);
      const leads = scores && span > 0 && part === 1;
      const { mood, since, toward } = moodOf(team, seat, leads);
      const thud = mood === 'buzz' && !still ? Math.exp(-since * 5) * 0.08 : 0;
      // In a close-up the other desks sink into the stage, and leave it to the team. They
      // all do while a question has the screen to itself.
      const isAway = focus.seat ? focus.seat !== seat : !hasTables;
      seat.sunk += ((isAway ? 1 : 0) - seat.sunk) * (seat.placed ? ease(isAway ? 9 : 4.5) : 1);
      seat.placed = true;
      seat.group.visible = seat.sunk < 0.95;
      if (!isAway || seat.group.visible) inUse.add(row);
      position.y = y + seat.lift + thud - seat.sunk * SUNK;
      seat.desk.raise(
        seat.lift,
        leads ? palette.primary : palette.raised,
        leads ? 0.8 : 1.5 - near,
      );

      // Players spring up from behind their desk once their phone is there, or the desk is theirs.
      const here = isHere(team) ? 1 : 0;
      seat.rising += ((here - seat.here) * 110 - seat.rising * 13) * delta;
      seat.here = still ? here : seat.here + seat.rising * delta;
      seat.people.visible = seat.here > 0.03;
      seat.people.position.y = (seat.here - 1) * 1.9;
      if (seat.people.visible) players.act(seat, delta, clock, { mood, since, toward });

      const won = mood === 'cheer' && clock - seat.joyAt < 3;
      const buzzed = mood === 'buzz' || team.buzzed;
      const hurt = mood === 'sad' && since < 1.6;
      let tint = null;
      if (won) tint = palette.success;
      else if (buzzed || hurt) tint = palette.secondary;
      else if (leads || (mood === 'cheer' && since < (view === 'intro' ? 9 : 1)))
        tint = palette.primary;
      if (tint) seat.tint = tint;
      seat.on += ((tint ? (leads ? 0.6 : 1) : 0) - seat.on) * ease(14);
      const lit = here || view === 'tables' ? 1 : 0.45;
      const dimmed = focus.seat && focus.seat !== seat ? 1 - 0.94 * near : 1;
      seat.desk.light(seat.on, seat.tint || palette.secondary, lit * dimmed);
      let tone = 'idle';
      if (won) tone = 'win';
      else if (buzzed || hurt) tone = 'buzz';
      else if (leads && (still || viewTime > waitFor(place))) tone = 'lead';
      else if (!here && view !== 'tables') tone = 'away';
      const table = view === 'tables' ? `Table ${i + 1}` : '';
      if (table && !here) {
        players.drawFront(seat, { name: table, hideScore: true }, { tone, photo: null });
        return;
      }
      players.drawFront(seat, table ? { ...team, hideScore: false } : team, {
        tone,
        place: scores ? rankOf(team) : 0,
        gain: clock - seat.gainAt < 1.6 ? seat.gain : table,
      });
    });

    // The step under a row follows its last desk down, and is up again before the first one.
    risers.forEach((riser, i) => {
      const isBare = !inUse.has(i + 1);
      const rate = riser.placed ? ease(isBare ? 7 : 16) : 1;
      riser.sunk += ((isBare ? 1 : 0) - riser.sunk) * rate;
      riser.placed = true;
      riser.sink(riser.sunk);
    });
  }

  /* ---- Light ---- */

  // How far the room is turned down, how black it is before a round, and how loudly the
  // audience cheers.
  const mood = { dim: 0, night: 0, joy: 0 };
  const ray = new THREE.Vector3();

  const headOf = (seat) => ({
    x: seat.group.position.x,
    y: seat.group.position.y + 1.45,
    z: seat.group.position.z - 0.4,
  });

  function light(delta) {
    const ease = easeOf(delta);
    const { seat } = focus;
    const buzzing = seat && view !== 'intro';
    const winner = [...seats.values()].find((other) => clock - other.joyAt < 2.8);
    const isNight = view === 'round' && !still && viewTime < ROUND_LANDS;
    let beam = { rest: 0.3 };
    let dim = near * 0.92;
    let glow = null;
    if (view === 'ceremony') {
      const waiting = podium.revealed > 1 && (!shown?.step || clock - shown.at > 2.6);
      if (waiting && !still) {
        // Searchlights while the drums roll.
        const x = Math.sin(clock * 2.1) * 3.6;
        beam = { target: { x, y: 0.6, z: 0.9 + Math.cos(clock * 1.3) * 0.8 }, power: 0.85 };
        dim = 0.86;
      } else if (shown?.step) {
        const { x, height } = shown.step;
        beam = { target: { x, y: height + 1.5, z: 0 }, power: 0.62, strength: 190 };
        glow = { x: x + 0.4, y: height + 2.4, z: 2.8, power: 3, color: palette.primary };
        dim = 0.42;
      }
    } else if (isNight) {
      // The lights go down, and the searchlights cross over the teams.
      const x = Math.cos((viewTime / ROUND_LANDS) * 3.6) * rowWidth() * 0.42;
      beam = { target: { x, y: 1, z: 0.6 }, power: 1 };
      dim = 0.97;
    } else if (arrival.seat && clock - arrival.at < 1.7) {
      beam = { target: headOf(arrival.seat), power: 0.9 };
    } else if (seat) {
      // All in one colour: green for a right answer, or else the theme's main one.
      const isRight = clock - seat.joyAt < 3;
      const color = isRight ? palette.success : palette.primary;
      beam = { target: headOf(seat), power: buzzing ? 0.45 : 0.85, spread: 1.5 };
      if (isRight) beam.tint = color;
      const { x, z } = seat.group.position;
      glow = { x: x - 0.2, y: 2.4, z: z + 2.2, power: buzzing && !isRight ? 9 : 4, color };
    } else if (winner) {
      const at = headOf(winner);
      beam = { target: at, power: 0.7, strength: 180 };
      glow = { x: at.x, y: at.y + 0.9, z: at.z + 2.4, power: 4, color: palette.success };
      dim = 0.3;
    } else if (view === 'scores' && (still || viewTime > 1.7)) {
      const first = seats.get(ranked()[0]?.id);
      if (first && first.on > 0.1) beam = { target: headOf(first), power: 0.6, strength: 170 };
      dim = 0.2;
    }
    mood.dim += (dim - mood.dim) * ease(view === 'round' ? 9 : 4);
    mood.night += ((isNight ? 1 : 0) - mood.night) * ease(isNight ? 8 : 16);
    arena.dim(mood.dim);
    backdrop.uniforms.level.value *= 1 - 0.7 * mood.night;

    // The spotlight covers the whole row, or closes in on whoever has the floor.
    if (seat) Object.assign(spot, headOf(seat));
    const close = near * near;
    const deep = (rows() - 1) * UP;
    const wide = view === 'ceremony' ? 5.6 : rowWidth() / 2 + 1.2;
    key.position.set(
      THREE.MathUtils.lerp(1.5, spot.x - 2.7, close),
      11 + deep,
      THREE.MathUtils.lerp(12.5, spot.z + 12.9, close),
    );
    key.target.position.set(spot.x * close, 1.2 + deep / 2, spot.z * close);
    key.angle = THREE.MathUtils.lerp(Math.min(0.95, Math.atan(wide / 15) + 0.14), 0.13, close);
    // Before a round lands, there is hardly more than the searchlights.
    key.intensity += ((isNight ? 50 : 430) - key.intensity) * ease(isNight ? 14 : 20);

    // A hung picture is kept darker where the page writes straight over it.
    const free = view === 'scores' || view === 'ceremony' ? 0.6 : 0.3;
    backdrop.uniforms.wordsFrom.value = board.on || focus.seat ? 1.3 : free;
    // The lamps hang just out of sight, so that none of them covers a word.
    ray.set(0, 1, 0.5).unproject(camera).sub(camera.position);
    const top = camera.position.y - (ray.y / ray.z) * (camera.position.z + 0.6);
    arena.beams.hang(Math.max(0, top + 0.8 - 9.6));
    arena.beams.update(delta, camera, beam);
    arena.update(delta, glow);
  }

  function update(delta) {
    clock += delta;
    viewTime += delta;
    runCues();
    if (answerAt !== null && clock >= answerAt) {
      answerAt = null;
      if (isLive()) moments.answer();
    }
    figures.clock.value = clock;
    const ceremony = view === 'ceremony';
    const seat = ceremony || view === 'scores' ? null : seats.get(focusId) || null;
    if (seat !== focus.seat) Object.assign(focus, { seat, time: 0 });
    focus.time += delta;
    near += ((seat ? 1 : 0) - near) * easeOf(delta)(seat ? 7 : 3.4);
    if (ceremony) {
      podium.update(delta, { still });
      const cheering = shown?.step && clock - shown.at < 2.4 ? 0.45 : 0;
      const joy = podium.revealed === 1 ? 1 : cheering;
      mood.joy += (joy - mood.joy) * easeOf(delta)(4);
      crowd.hall.visible = camera.aspect > 1.15;
      crowd.move(clock, mood.joy, arena.lightning.level());
    } else moveTeams(delta);
    moveCamera(delta);
    light(delta);
    const deep = (rows() - 1) * BACK;
    board.update(delta, { deep: Math.max(6, shot[2] + 2.3 + deep), still });
  }

  /* ---- Running ---- */

  function loop(now) {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    const raw = Math.max(0, now - last) / 1000;
    last = now;
    arena.watchSpeed(raw);
    update(Math.min(raw, 0.05));
    arena.draw();
  }

  function requestStill() {
    if (!still || stillFrame || disposed) return;
    stillFrame = requestAnimationFrame(() => {
      stillFrame = 0;
      for (let i = 0; i < 12; i += 1) update(0.05);
      arena.draw();
    });
  }

  /** On a still set nobody cheers for longer than on a moving one either. */
  function settleStill() {
    if (!still) return;
    window.clearTimeout(settling);
    settling = window.setTimeout(() => {
      clock += 3;
      requestStill();
    }, 3000);
  }

  function repaint() {
    figures.recolor();
    crowd.recolor();
    podium.paint();
    for (const seat of seats.values()) seat.drawn = '';
  }

  function setTheme(next, choices) {
    arena.setTheme(next, choices);
    board.setFrame(choices?.frame, glowOf(choices));
    repaint();
    requestStill();
  }

  const showGain = (seat, points) =>
    Object.assign(seat, { gain: points ? signed(points) : '', gainAt: clock });

  /** The pillars of the best teams go off as they start and as they arrive. */
  function cheerScores() {
    ranked()
      .slice(0, 5)
      .forEach((team, place) => {
        const { position } = seats.get(team.id).group;
        cue(waitFor(place), () => moments.launch(position));
        cue(
          waitFor(place) + PILLAR_GROWS,
          () => place < 3 && moments.arrive(position, place === 0),
        );
      });
  }

  /** The question goes on to the next team. */
  function handOver() {
    const seat = seats.get(heirId);
    heirId = null;
    if (seat && isLive()) moments.handed(homeOf(seat));
  }

  /** A team that has just joined, on its own phone. */
  function greet() {
    const [team] = teams;
    const seat = seats.get(team?.id);
    if (!seat || team.hideScore) return;
    seat.cameAt = clock;
    moments.greet(seat.group.position);
  }

  function struck(seat) {
    if (still) return;
    const buzzer = players.buzzerOf(seat);
    buzzer.y += seat.sunk * SUNK;
    moments.struck(homeOf(seat), buzzer);
  }

  setTheme(colors, effects);
  layGround();
  document.fonts
    ?.load(`800 64px ${FONT}`, 'Team 0123')
    .then(() => {
      repaint();
      requestStill();
    })
    .catch(() => {});

  return {
    /** Whether anything moves here, or only what has come of it is drawn. */
    moves: !still,
    resize(width, height) {
      arena.resize(width, height);
      shot = null;
      requestStill();
    },
    setTheme,
    /** A picture to stand behind the desks, or nothing for the curtain. */
    setBackdrop: (src) => backdrop.hang(src, requestStill),
    /** `{ id, name, kind, members, photo, look, score, connected, buzzed }` per team, in order. */
    setTeams(next) {
      const ids = new Set(next.map((team) => team.id));
      for (const [id, seat] of seats) {
        if (ids.has(id)) continue;
        scene.remove(seat.group);
        seats.delete(id);
      }
      const places = new Map(teams.map((team, i) => [team.id, i]));
      const arrived = [];
      next.forEach((team, i) => {
        const look = team.look ?? i;
        let seat = seats.get(team.id);
        if (seat && (seat.players !== membersOf(team).join() || seat.look !== look)) {
          scene.remove(seat.group);
          seat = null;
        }
        if (!seat) {
          seat = players.makeSeat(team, look);
          scene.add(seat.group);
          seats.set(team.id, seat);
          // On a phone they spring up as soon as it has joined.
          seat.here = (view === 'lobby' && !team.connected) || (view === 'solo' && !still) ? 0 : 1;
          figures.recolor();
        } else if (['lobby', 'tables'].includes(view) && isHere(team) && seat.here < 0.5) {
          // A phone has joined: light, a ripple through the floor, and there they are.
          seat.cameAt = clock;
          Object.assign(arrival, { seat, at: clock });
          arrived.push(i);
        }
        // Empty desks change places unseen: one looks like another.
        if (view === 'tables' && seat.here < 0.1 && places.get(team.id) !== i) seat.placed = false;
        if (seat.photoSrc !== (team.photo || '')) players.loadPhoto(seat, team.photo, requestStill);
      });
      teams = next;
      layGround();
      if (!still)
        for (const i of arrived)
          (view === 'tables' ? moments.present : moments.seated)(placeFor(i));
      requestStill();
    },
    /**
     * `act` tells two of the same view apart, such as one round right after another, and
     * `opening` says how a round opens.
     */
    setView(next, nextAct = '', opening = 0) {
      if (next === view && nextAct === act) return;
      const isCut = [next, view].some((name) => name === 'scores' || name === 'ceremony');
      view = next;
      act = nextAct;
      viewTime = 0;
      const ceremony = next === 'ceremony';
      podium.group.visible = ceremony;
      crowd.hall.visible = ceremony;
      for (const seat of seats.values()) seat.group.visible = !ceremony;
      if (ceremony) {
        shown = { step: null, at: clock };
        const best = ranked().slice(0, 3);
        podium.build(
          best.map((team, i) => ({
            team,
            place: rankOf(team),
            look: seats.get(team.id)?.look ?? i,
          })),
        );
      }
      layGround();
      cues.length = 0;
      arena.clear();
      arena.confetti.keep(ceremony ? 60 : 5);
      if (isCut) {
        // A new scene: it comes up from black, with everything already in its place.
        arena.fadeIn(0.7);
        shot = null;
        near = 0;
        for (const seat of seats.values()) Object.assign(seat, { placed: false, lift: 0, sunk: 0 });
      }
      if (next === 'round' && !still) moments.openRound(opening, ROUND_LANDS);
      if (next === 'intro') cue(0.45, moments.welcome);
      if (next === 'solo') {
        if (!still) for (const seat of seats.values()) seat.here = 0;
        cue(0.35, greet);
      }
      if (next === 'scores' && teams.some((team) => team.score !== teams[0].score)) cheerScores();
      requestStill();
    },
    /** How much of the screen, from the bottom, the desks may use. */
    setShare(next) {
      share = next;
      requestStill();
    },
    /** Lets the desks sink into the stage, or brings them back. A close-up still works. */
    setTables(isThere) {
      hasTables = isThere;
      requestStill();
    },
    setFocus(id) {
      const seat = id && id !== focusId ? seats.get(id) : null;
      focusId = id;
      if (id && id === heirId) handOver();
      if (seat && view === 'play' && clock - seat.buzzAt < 0.7) struck(seat);
      if (seat && view === 'intro')
        cue(0.5, () => focusId === id && moments.present(seat.group.position));
      requestStill();
    },
    /** Lights the big screen behind this element of the page, or switches it off. */
    setBoard(element, tone) {
      board.follow(element, tone);
      // A moment later, when the board hangs where it belongs.
      answerAt = element && tone === 'answer' ? clock + 0.1 : null;
      requestStill();
    },
    /** How much time is left, 0 to 1. The edge of the big screen burns down with it. */
    setClock(left) {
      board.setClock(left);
      requestStill();
    },
    /**
     * `isHanded`: another team was wrong, and now it is this team's turn. It lights up
     * when the screen turns to it, after the cross for the team before.
     */
    buzz(id, isHanded = false) {
      const seat = seats.get(id);
      if (!seat) return;
      heirId = isHanded && view !== 'solo' ? id : null;
      if (heirId) {
        if (focusId === id) handOver();
        return;
      }
      // On the team's own phone it has happened already: see `slam`.
      if (view !== 'solo') seat.buzzAt = clock;
      if (focusId === id) struck(seat);
      else if (!still) {
        const { x, z } = seat.group.position;
        floor.wave(x, z, palette.secondary, { power: 0.5, speed: 7, life: 1.3 });
      }
      requestStill();
    },
    /** A press on the team's own phone: everything at once, before it is known who was first. */
    slam() {
      const seat = seats.get(teams[0]?.id);
      if (!seat) return;
      seat.buzzAt = clock;
      requestStill();
      if (!still) moments.slam(seat.group.position, players.buzzerOf(seat));
    },
    /** And it was the first press of all. */
    triumph() {
      const seat = seats.get(teams[0]?.id);
      if (!seat || still) return;
      seat.cameAt = clock;
      moments.triumph(seat.group.position);
    },
    /** Wrong. The points that it costs, if any, follow with `sigh`. */
    slump() {
      const seat = seats.get(teams[0]?.id);
      if (!seat) return;
      Object.assign(seat, { sadAt: clock, joyAt: -99, buzzAt: -99 });
      requestStill();
      settleStill();
    },
    /** More points: the players cheer. Fewer: they sink. */
    cheer(id, points) {
      const seat = seats.get(id);
      if (!seat) return;
      Object.assign(seat, { joyAt: clock, sadAt: -99 });
      showGain(seat, points);
      const { position } = seat.group;
      Object.assign(applause, { until: clock + 2.4, x: position.x });
      if (view === 'solo' && isLive()) moments.greet(position);
      requestStill();
      settleStill();
    },
    sigh(id, points) {
      const seat = seats.get(id);
      if (!seat) return;
      Object.assign(seat, { sadAt: clock, joyAt: -99, buzzAt: -99 });
      showGain(seat, points);
      requestStill();
      settleStill();
    },
    /** The host has marked this team's answer. `isQuick`: the next one follows at once. */
    right(id, isQuick) {
      const seat = seats.get(id);
      if (!seat || !isLive()) return;
      board.flash(palette.success);
      if (focusId === id) moments.right(homeOf(seat));
      else moments.rightInRow(homeOf(seat), isQuick);
    },
    wrong(id, isQuick) {
      const seat = seats.get(id);
      if (!seat) return;
      // The team sinks even if it costs no points.
      if (clock - seat.sadAt > 1) Object.assign(seat, { sadAt: clock, joyAt: -99, buzzAt: -99 });
      requestStill();
      settleStill();
      if (isLive()) moments.wrong(players.buzzerOf(seat), isQuick);
    },
    /** Everybody has been introduced: let the quiz begin. */
    salute() {
      if (isLive()) moments.salute();
    },
    /** Brings the team in this place (3, 2, then 1) onto the podium. */
    reveal(place) {
      const step = podium.reveal(place);
      shown = { step, at: clock };
      if (step && !still) moments.crown(step, place);
      requestStill();
    },
    /** What a still set shows, as a canvas, once the photo of a team is there too. */
    async picture() {
      const waits = [...seats.values()].filter((seat) => seat.photoSrc && !seat.photo);
      for (let i = 0; i < 40 && waits.some((seat) => !seat.photo); i += 1)
        await new Promise((resolve) => {
          window.setTimeout(resolve, 50);
        });
      for (let i = 0; i < 24; i += 1) update(0.05);
      arena.draw();
      return canvas;
    },
    start() {
      if (still) {
        requestStill();
        return;
      }
      if (running) return;
      running = true;
      last = performance.now();
      frame = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      cancelAnimationFrame(frame);
    },
    dispose() {
      disposed = true;
      running = false;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(stillFrame);
      window.clearTimeout(settling);
      arena.dispose();
    },
  };
}
