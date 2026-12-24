import * as THREE from 'three';
import { signed } from '../../utils/format.js';
import { membersOf } from '../../utils/quizFactory.js';
import { createArena } from './arena.js';
import { createCrowd } from './crowd.js';
import { createLedBoard } from './ledBoard.js';
import { createPodium } from './podium.js';
import { createSeats } from './seats.js';
import { createRiser, createStage } from './setPieces.js';
import { clamp01, smooth } from './shapes.js';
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
// When the name of a new round lands, in seconds. The page keeps the same time.
const ROUND_LANDS = 1.1;
const rowsFor = (count) => (count < 10 ? 1 : count < 25 ? 2 : 3);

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
  const risers = [1, 2].map(() => createRiser(arena));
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
  // What the theme chose for the set.
  const chosen = {};

  /* ---- State ---- */
  let teams = [];
  const seats = new Map();
  let view = 'play';
  let share = 0.4;
  let focusId = null;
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

  /* Things that happen a little later, unless something else begins first. */
  const cues = [];
  const cue = (wait, action) => !still && cues.push({ at: clock + wait, action });
  function runCues() {
    for (const { action } of cues.filter(({ at }) => at <= clock)) action();
    const waiting = cues.filter(({ at }) => at > clock);
    cues.splice(0, cues.length, ...waiting);
  }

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
    return { x, y: FLOOR + row * UP, z: forward - row * BACK, turn: -x * bend };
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
      focus.seat.group.localToWorld(eye);
      focus.seat.group.localToWorld(look);
      const rate = view === 'intro' ? 4.4 : 7;
      return isWide
        ? { drop: 0.01, side: -0.2, roll: 0.035, rate }
        : { drop: -0.08, side: 0, roll: 0.02, rate };
    }
    if (view === 'solo') {
      // A single team, on its own phone.
      eye.set(0.5, 1.95, distanceFor(2.7, 3.5));
      look.set(0, 1.28, 0);
      return { drop: 0, side: 0, roll: 0, rate: 3 };
    }
    const deep = rows() - 1;
    const tall = 3.15 + deep * UP;
    const middle = 1.42 + (deep * UP) / 2;
    // The ends of a long row come towards the camera, so step back by as much.
    const reach = placeFor(across() - 1).z;
    eye.set(0, 3 + deep * 1.7, distanceFor(rowWidth() + 0.4, tall, share) + Math.max(0, reach));
    look.set(0, middle, 0);
    return { drop: 0.5 - share / 2, side: 0, roll: 0, rate: 3 };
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

  /** When the pillar of the team in this place starts to grow. The best one is last. */
  const waitFor = (place) => 0.45 + (teams.length - 1 - place) * Math.min(0.2, 1.4 / teams.length);

  function moveTeams(delta) {
    const ease = easeOf(delta);
    const scores = view === 'scores';
    const order = scores ? ranked() : teams;
    const points = teams.map((team) => Number(team.score) || 0);
    const least = Math.min(...points);
    const span = Math.max(...points) - least;

    teams.forEach((team, i) => {
      const seat = seats.get(team.id);
      const place = order.indexOf(team);
      const { x, y, z, turn } = placeFor(place);
      const { position, rotation } = seat.group;
      const step = seat.placed ? ease(3.2) : 1;
      seat.placed = true;
      position.x += (x - position.x) * step;
      position.z += (z - position.z) * step;
      rotation.y += (turn - rotation.y) * step;

      // The pillars wait a moment, then grow from last place to first.
      const part = span ? (points[i] - least) / span : 0;
      const wait = waitFor(place);
      const goal = scores ? (0.25 + part * 2.15) * smooth(clamp01((viewTime - wait) / 0.55)) : 0;
      seat.lift += (goal - seat.lift) * ease(5);
      const leads = scores && span > 0 && part === 1;
      const { mood, since, toward } = moodOf(team, seat, leads);
      const thud = mood === 'buzz' && !still ? Math.exp(-since * 5) * 0.08 : 0;
      // In a close-up the other desks sink into the stage, and leave it to the team.
      const away = focus.seat && focus.seat !== seat ? 1 : 0;
      seat.sunk += (away - seat.sunk) * ease(away ? 6 : 4.5);
      seat.group.visible = seat.sunk < 0.95;
      position.y = y + seat.lift + thud - seat.sunk * SUNK;
      seat.desk.raise(
        seat.lift,
        leads ? palette.primary : palette.raised,
        leads ? 0.8 : 1.5 - near,
      );

      // Players spring up from behind their desk once their phone is there.
      const here = view !== 'lobby' || team.connected ? 1 : 0;
      seat.rising += ((here - seat.here) * 110 - seat.rising * 13) * delta;
      seat.here = still ? here : seat.here + seat.rising * delta;
      seat.people.visible = seat.here > 0.03;
      seat.people.position.y = (seat.here - 1) * 1.9;
      if (seat.people.visible) players.act(seat, delta, clock, { mood, since, toward });

      const won = mood === 'cheer' && clock - seat.joyAt < 3;
      const buzzed = mood === 'buzz';
      const hurt = mood === 'sad' && since < 1.6;
      let tint = null;
      if (won) tint = palette.success;
      else if (buzzed || hurt) tint = palette.secondary;
      else if (leads || (mood === 'cheer' && since < (view === 'intro' ? 9 : 1)))
        tint = palette.primary;
      if (tint) seat.tint = tint;
      seat.on += ((tint ? (leads ? 0.6 : 1) : 0) - seat.on) * ease(14);
      const lit = here ? 1 : 0.45;
      const dimmed = focus.seat && focus.seat !== seat ? 1 - 0.94 * near : 1;
      seat.desk.light(seat.on, seat.tint || palette.secondary, lit * dimmed, seat.own);
      let tone = 'idle';
      if (won) tone = 'win';
      else if (buzzed || hurt) tone = 'buzz';
      else if (leads && viewTime > wait) tone = 'lead';
      else if (!here) tone = 'away';
      players.drawFront(seat, team, {
        tone,
        place: scores ? rankOf(team) : 0,
        gain: clock - seat.gainAt < 1.6 ? seat.gain : '',
      });
    });
  }

  /* ---- Light ---- */

  // How far the room is turned down, and how loudly the audience cheers.
  const mood = { dim: 0, joy: 0 };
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
    } else if (view === 'round' && !still && viewTime < ROUND_LANDS) {
      // The lights go down, and the searchlights cross over the teams.
      const x = Math.cos((viewTime / ROUND_LANDS) * 3.6) * rowWidth() * 0.42;
      beam = { target: { x, y: 1, z: 0.6 }, power: 1 };
      dim = 0.97;
    } else if (arrival.seat && clock - arrival.at < 1.7) {
      beam = { target: headOf(arrival.seat), power: 0.9 };
    } else if (seat) {
      beam = { target: headOf(seat), power: buzzing ? 0.45 : 0.85, spread: 1.5 };
      const { x, z } = seat.group.position;
      const color = buzzing ? palette.primary : palette.text;
      glow = { x: x - 0.2, y: 2.4, z: z + 2.2, power: buzzing ? 9 : 4, color };
    } else if (winner) {
      const at = headOf(winner);
      beam = { target: at, power: 0.7, strength: 180 };
      glow = { x: at.x, y: at.y + 0.9, z: at.z + 2.4, power: 4, color: palette.success };
      dim = 0.3;
    } else if (view === 'scores' && viewTime > 1.7) {
      const first = seats.get(ranked()[0]?.id);
      if (first && first.on > 0.1) beam = { target: headOf(first), power: 0.6, strength: 170 };
      dim = 0.2;
    }
    mood.dim += (dim - mood.dim) * ease(view === 'round' ? 9 : 4);
    arena.dim(mood.dim);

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
    const dark = view === 'round' && !still && viewTime < ROUND_LANDS ? 0.16 : 1;
    key.intensity += (430 * dark - key.intensity) * ease(dark < 1 ? 14 : 20);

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

  function repaint() {
    figures.recolor(chosen.shirts === 'team');
    crowd.recolor();
    podium.paint();
    for (const seat of seats.values()) {
      seat.drawn = '';
      seat.own = chosen.shirts === 'team' ? players.colorOf(seat.look) : null;
    }
  }

  function setTheme(next, choices) {
    Object.assign(chosen, choices);
    arena.setTheme(next, choices);
    board.setFrame(chosen.frame);
    repaint();
    requestStill();
  }

  /** Rockets behind the podium, one after another. */
  function celebrate(count = 7) {
    const colors = ['primary', 'text', 'secondary', 'primary', 'success', 'text', 'primary'];
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 ? 1 : -1;
      arena.fireworks.launch(side * (3.2 + ((i * 1.7) % 4.6)), 5.6 + ((i * 2.3) % 2.6), -6.4, {
        wait: i * 0.38,
        wide: 6 + ((i * 1.3) % 2),
        color: colors[i % colors.length],
      });
    }
  }

  const showGain = (seat, points) =>
    Object.assign(seat, { gain: points ? signed(points) : '', gainAt: clock });
  /** A team in the spotlight for the first time: fire, sparks and a burst of light. */
  function present(seat) {
    const { x, z } = seat.group.position;
    arena.burst.flash(x, FLOOR + 1.9, z - 1.6, palette.primary, 11);
    floor.wave(x, z, palette.primary, { power: 0.8, speed: 7, life: 1.8 });
    for (const side of [-1, 1]) {
      // The one on the right stays clear of the team's name.
      const out = side < 0 ? 1.45 : 1.1;
      arena.flames.fire(x + side * out, FLOOR, z - 1.4, { tall: 3.4, seconds: 1.25 });
      arena.sparks.light(x + side * 1.05, FLOOR, z - 0.9, { seconds: 1.5, speed: 7.6, wide: 0.13 });
    }
  }

  /** The name of a new round has landed on the board. */
  function openRound() {
    const side = rowWidth() / 2 + 0.7;
    arena.burst.flash(0, 5, -4, palette.primary, 30);
    floor.wave(0, 1, palette.primary, { power: 0.9, speed: 9, life: 2 });
    arena.shake(0.7);
    for (const x of [-side, side]) arena.flames.fire(x, FLOOR, -1, { tall: 4.4, seconds: 1.4 });
  }

  /** Lights up the pillars of the best teams as they arrive, the leader's most of all. */
  function cheerScores() {
    ranked()
      .slice(0, 3)
      .forEach((team, place) => {
        cue(waitFor(place) + 0.75, () => {
          const { x, z } = seats.get(team.id).group.position;
          const first = place === 0;
          floor.wave(x, z, palette.primary, { power: first ? 0.9 : 0.4, speed: 8, life: 1.7 });
          if (!first) return;
          const top = seats.get(team.id).group.position.y + 1.4;
          arena.burst.flash(x, top, z - 1.4, palette.primary, 13);
          for (const side of [-1, 1])
            arena.sparks.light(x + side * 1.15, FLOOR, z, { seconds: 1.7, speed: 9, wide: 0.1 });
        });
      });
  }

  const strike = (seat) => {
    if (!still) arena.strike(players.buzzerOf(seat));
  };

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
          seat.here = view === 'lobby' && !team.connected ? 0 : 1;
          figures.recolor();
        } else if (view === 'lobby' && team.connected && seat.here < 0.5) {
          // A phone has joined: light, a ripple through the floor, and there they are.
          seat.cameAt = clock;
          Object.assign(arrival, { seat, at: clock });
          if (!still) {
            const { x, y, z } = seat.group.position;
            floor.wave(x, z, palette.primary, { power: 0.6, speed: 7, life: 1.7 });
            arena.sparks.light(x, y + 1.2, z, { seconds: 0.2, speed: 6, wide: 0.5, life: 0.9 });
          }
        }
        if (seat.photoSrc !== (team.photo || '')) players.loadPhoto(seat, team.photo, requestStill);
      });
      teams = next;
      layGround();
      requestStill();
    },
    setView(next) {
      if (next === view) return;
      const isCut = [next, view].some((name) => name === 'scores' || name === 'ceremony');
      view = next;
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
      if (next === 'round') cue(ROUND_LANDS, openRound);
      if (next === 'scores' && teams.some((team) => team.score !== teams[0].score)) cheerScores();
      requestStill();
    },
    /** How much of the screen, from the bottom, the desks may use. */
    setShare(next) {
      share = next;
      requestStill();
    },
    setFocus(id) {
      const seat = id && id !== focusId ? seats.get(id) : null;
      focusId = id;
      cues.length = 0;
      if (seat && view === 'play' && clock - seat.buzzAt < 0.7) strike(seat);
      if (seat && view === 'intro') cue(0.5, () => present(seat));
      requestStill();
    },
    /** Lights the big screen behind this element of the page, or switches it off. */
    setBoard(element, tone) {
      board.follow(element, tone);
      if (element && tone === 'answer' && !still)
        floor.wave(0, 1.2, palette.success, { power: 0.5, speed: 9, life: 1.8 });
      requestStill();
    },
    /** How much time is left, 0 to 1. The edge of the big screen burns down with it. */
    setClock(left, isCritical) {
      board.setClock(left, isCritical);
      requestStill();
    },
    buzz(id) {
      const seat = seats.get(id);
      if (!seat) return;
      seat.buzzAt = clock;
      if (focusId === id) strike(seat);
      else if (!still) {
        const { x, z } = seat.group.position;
        floor.wave(x, z, palette.secondary, { power: 0.5, speed: 7, life: 1.3 });
      }
      requestStill();
    },
    cheer(id, points) {
      const seat = seats.get(id);
      if (!seat) return;
      Object.assign(seat, { joyAt: clock, sadAt: -99 });
      showGain(seat, points);
      const { x, y, z } = seat.group.position;
      Object.assign(applause, { until: clock + 2.4, x });
      if (!still) {
        floor.wave(x, z, palette.success, { power: 0.8, speed: 8, life: 1.9 });
        arena.burst.flash(x, y + 1.7, z - 1.6, palette.success, 15);
        board.flash(palette.success);
        // Nothing may fly in front of the words on the board, so with one on, the confetti
        // stays low around the team, and the rest goes up behind the board.
        const low = board.on;
        for (const side of [-1, 1])
          arena.confetti.burst(x + side * 1.2, y + 0.7, z - 0.3, {
            power: low ? 0.42 : 0.8,
            part: 0.12,
            lean: side * 0.12,
          });
        if (low) arena.confetti.burst(x, 2.4, -4.6, { power: 0.9, part: 0.2, wide: 1.6 });
      }
      requestStill();
    },
    sigh(id, points) {
      const seat = seats.get(id);
      if (!seat) return;
      Object.assign(seat, { sadAt: clock, joyAt: -99, buzzAt: -99 });
      showGain(seat, points);
      if (!still) board.flash(palette.secondary);
      requestStill();
    },
    /** Brings the team in this place (3, 2, then 1) onto the podium. */
    reveal(place) {
      const step = podium.reveal(place);
      shown = { step, at: clock };
      if (step && !still) {
        const { x, height } = step;
        const first = place === 1;
        floor.wave(x, 0, palette.primary, { power: 0.9, speed: 8, life: 2 });
        // From both sides, never through the name that has just come up in the middle.
        arena.burst.flash(x, height + 1.9, -1.8, palette.primary, first ? 20 : 11);
        if (first) celebrate();
        for (const side of [-1, 1]) {
          const reach = first ? 5 : 2.7;
          if (place < 3)
            arena.flames.fire(x + side * (first ? 4 : 1.75), FLOOR, -1.4, {
              tall: first ? 5.6 : 3.6,
              seconds: first ? 2.2 : 1.3,
            });
          arena.confetti.burst(x + side * reach, first ? 1 : height + 0.4, -0.2, {
            power: first ? 1.15 : 0.7,
            part: first ? 0.3 : 0.16,
            lean: side * (first ? -0.04 : 0.02),
          });
          if (first)
            arena.sparks.light(side * 4.7, FLOOR, -0.6, { seconds: 5, speed: 10, wide: 0.12 });
        }
      }
      requestStill();
    },
    /** One more shower of confetti over the podium. */
    shower() {
      if (still) return;
      celebrate(6);
      for (const side of [-1, 1]) {
        arena.sparks.light(side * 4.7, FLOOR, -0.6, { seconds: 3, speed: 10, wide: 0.12 });
        arena.confetti.burst(side * 5, 1, 0.4, { power: 1.2, part: 0.24, lean: side * -0.04 });
      }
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
      arena.dispose();
    },
  };
}
