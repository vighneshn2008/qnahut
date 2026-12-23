import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CAST, createPeople, POSES } from './people.js';
import { createStudioKit } from './studioKit.js';
import { ordinal } from '../../utils/format.js';
import { membersOf } from '../../utils/quizFactory.js';

/**
 * The live set shown behind a running quiz: every real team at its table,
 * reacting to buzzes and scores as they happen.
 *
 * `setView` picks what the set is doing:
 *   play      teams at their tables along the bottom, the page's board above
 *   lobby     the same, but only teams whose phone has joined are in their seats
 *   intro     the camera visits one team at a time (`setFocus`)
 *   scores    tables rise into a staircase, best team on the left
 *   ceremony  a podium for the top three, revealed with `reveal(place)`
 *   solo      one table, close up, for a team's own phone
 */

const FONT = "'Unbounded Variable', 'Arial Black', sans-serif";
const SEAT_WIDTH = 2.15;
const PODIUM = [
  { x: 0, height: 1.7 },
  { x: -2.7, height: 1.1 },
  { x: 2.7, height: 0.65 },
];

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (x) => x * x * (3 - 2 * x);

export function createTeamStage(canvas, { colors, compact = false, still = false }) {
  let platform = { width: 9, depth: 3.2 };
  const kit = createStudioKit(canvas, {
    compact,
    still,
    beamTail: 1.35,
    groundAt: (x, z) =>
      Math.hypot(x / platform.width, (z + 0.4) / platform.depth) < 1 ? 0.27 : 0.02,
  });
  const { scene, camera, size, palette, mats, css, track, canvasTexture, mesh } = kit;
  const { wallMaterial, key, rimA, rimB, burst, moveConfetti, moveSpots } = kit;
  const { add, geometry, themed, makePerson, movePerson } = createPeople({ track, mats });

  /* ---- The platform, an oval as wide as the row of tables ---- */
  const base = new THREE.Group();
  scene.add(base);
  mesh(new THREE.CylinderGeometry(1, 1.01, 0.25, 96), mats.stage, base, [0, 0.125, 0]);
  const rim = mesh(
    new THREE.CylinderGeometry(1.004, 1.004, 0.035, 96, 1, true),
    mats.trim,
    base,
    [0, 0.235, 0],
  );
  rim.castShadow = false;

  /* ---- Tables ---- */
  const deskShape = track(new RoundedBoxGeometry(1.7, 1.0, 0.66, 5, 0.08));
  const deskTop = track(new RoundedBoxGeometry(1.8, 0.07, 0.78, 3, 0.035));
  const panelShape = track(new THREE.PlaneGeometry(1.56, 0.82));
  const buttonShape = track(new THREE.SphereGeometry(0.15, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2));
  const buttonRing = track(new THREE.CylinderGeometry(0.19, 0.2, 0.05, 28));
  const columnShape = track(new RoundedBoxGeometry(1.86, 1, 1.5, 3, 0.04));

  let teams = [];
  const seats = new Map();
  const cast = new THREE.Group();
  scene.add(cast);

  function makePlayers(team, look, standing) {
    return membersOf(team).map((kind, m) => {
      const faces = CAST[kind];
      // The second player starts further along, so a pair never looks alike.
      return makePerson({ ...faces[(look + m * 3) % faces.length], shirt: 'text', standing });
    });
  }

  function makeSeat(team, look) {
    const group = new THREE.Group();
    cast.add(group);
    add(group, deskShape, mats.body, [0, 0.5, 0]);
    add(group, deskTop, mats.trim, [0, 1.02, 0]);
    const surface = canvasTexture(768, 404);
    const front = track(new THREE.MeshBasicMaterial({ map: surface.texture }));
    add(group, panelShape, front, [0, 0.5, 0.334], false);
    add(group, buttonRing, mats.dark, [0.62, 1.08, 0.12]);
    const buttonMaterial = track(
      new THREE.MeshStandardMaterial({ roughness: 0.25, emissiveIntensity: 0.3 }),
    );
    buttonMaterial.color.copy(palette.secondary);
    buttonMaterial.emissive.copy(palette.secondary);
    const button = add(group, buttonShape, buttonMaterial, [0.62, 1.1, 0.12]);
    const people = new THREE.Group();
    group.add(people);
    const members = makePlayers(team, look, false);
    members.forEach((person, m) => {
      person.group.position.set(members.length === 1 ? 0 : [-0.42, 0.42][m], 0.92, -0.52);
      person.group.scale.setScalar(0.88);
      people.add(person.group);
    });
    const column = add(group, columnShape, mats.stage, [0, -0.5, -0.3]);
    column.visible = false;
    return {
      look,
      players: membersOf(team).join(),
      group,
      people,
      members,
      surface,
      button,
      buttonMaterial,
      column,
      here: 1,
      lift: 0,
      placed: false,
      buzzAt: -99,
      joyUntil: -99,
      sadUntil: -99,
      drawn: '',
      photo: null,
      photoSrc: '',
    };
  }

  /** Shrinks the type until `text` fits, then shortens it if it still doesn't. */
  function fitText(ctx, text, weight, start, min, width) {
    let fontSize = start;
    do {
      ctx.font = `${weight} ${fontSize}px ${FONT}`;
      fontSize -= 4;
    } while (fontSize >= min && ctx.measureText(text).width > width);
    let shown = text;
    while (shown.length > 2 && ctx.measureText(shown).width > width) {
      shown = `${shown.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
    }
    return shown;
  }

  /** One line, or two when a long name would have to be tiny. */
  function nameLines(ctx, name, room) {
    ctx.font = `750 72px ${FONT}`;
    const spaces = [...name.matchAll(/ /g)].map(({ index }) => index);
    if (!spaces.length || ctx.measureText(name).width <= room) return [name];
    const off = (index) => Math.abs(index - name.length / 2);
    const at = spaces.reduce((best, index) => (off(index) < off(best) ? index : best));
    return [name.slice(0, at), name.slice(at + 1)];
  }

  function drawFront(team, seat, tone) {
    const place = view === 'scores' ? rankOf(team) : 0;
    const stamp = [
      team.name,
      team.hideScore ? '' : team.score,
      tone,
      place,
      seat.photoSrc && !!seat.photo,
    ].join('|');
    if (seat.drawn === stamp) return;
    seat.drawn = stamp;
    const { ctx, width, height, texture } = seat.surface;
    const [fill, text] = {
      idle: ['raised', css('text')],
      buzz: ['secondary', '#ffffff'],
      win: ['success', css('void')],
    }[tone];
    ctx.fillStyle = css(fill);
    ctx.fillRect(0, 0, width, height);
    ctx.textBaseline = 'middle';
    let left = 0;
    if (seat.photo) {
      const edge = 264;
      const { width: w, height: h } = seat.photo;
      const crop = Math.min(w, h);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(40, 70, edge, edge, 48);
      ctx.clip();
      ctx.drawImage(seat.photo, (w - crop) / 2, (h - crop) / 2, crop, crop, 40, 70, edge, edge);
      ctx.restore();
      left = 300;
    }
    const middle = left + (width - left) / 2;
    const room = width - left - 70;
    ctx.textAlign = 'center';
    ctx.fillStyle = text;
    const lines = nameLines(ctx, team.name, room);
    const longest = [...lines].sort((a, b) => b.length - a.length)[0];
    const start = lines.length > 1 ? 84 : 112;
    fitText(ctx, longest, 750, start, 46, room); // the same size for both lines
    const size = Math.max(46, parseInt(ctx.font.match(/(\d+)px/)[1], 10));
    const top = team.hideScore ? height / 2 : lines.length > 1 ? 126 : 140;
    lines.forEach((line, i) => {
      const y = top + (i - (lines.length - 1) / 2) * 84;
      ctx.fillText(fitText(ctx, line, 750, size, 46, room), middle, y);
    });
    if (!team.hideScore) {
      ctx.fillStyle = tone === 'idle' ? css('primary') : text;
      const score = Number(team.score) || 0;
      const line = place ? `${ordinal(place)}   ${score}` : `${score}`;
      const most = lines.length > 1 ? 116 : 136;
      ctx.fillText(fitText(ctx, line, 800, most, 60, room), middle, lines.length > 1 ? 300 : 286);
    }
    texture.needsUpdate = true;
  }

  const rankOf = (team) => 1 + teams.filter((other) => other.score > team.score).length;
  const ranked = () => [...teams].sort((a, b) => b.score - a.score);

  function loadPhoto(seat, src) {
    seat.photoSrc = src || '';
    seat.photo = null;
    if (!src) return;
    const image = new Image();
    image.onload = () => {
      if (seat.photoSrc !== src) return;
      seat.photo = image;
      requestStill();
    };
    image.src = src;
  }

  /* ---- The winners' podium, built the first time it is needed ---- */
  const podium = new THREE.Group();
  podium.visible = false;
  scene.add(podium);
  let steps = [];
  let winners = [];
  let revealed = 4;
  const stepShape = track(new RoundedBoxGeometry(2.6, 1, 2.0, 4, 0.05));

  function buildPodium() {
    podium.clear();
    winners = ranked().slice(0, 3);
    revealed = 4;
    steps = winners.map((team, i) => {
      const { x, height } = PODIUM[i];
      const group = new THREE.Group();
      group.position.set(x, 0.25, 0);
      podium.add(group);
      const block = add(group, stepShape, i === 0 ? mats.trim : mats.body, [0, height / 2, 0]);
      block.scale.y = height;
      const surface = canvasTexture(256, 256);
      const { ctx, texture } = surface;
      ctx.fillStyle = i === 0 ? css('void') : css('primary');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `850 190px ${FONT}`;
      ctx.fillText(String(rankOf(team)), 128, 138);
      texture.needsUpdate = true;
      const number = add(
        group,
        geometry('stepNumber', () => new THREE.PlaneGeometry(0.6, 0.6)),
        track(new THREE.MeshBasicMaterial({ map: texture, transparent: true })),
        [0, height / 2, 1.012],
        false,
      );
      number.receiveShadow = false;
      const people = new THREE.Group();
      people.position.y = height;
      group.add(people);
      const members = makePlayers(team, seats.get(team.id)?.look ?? i, true);
      members.forEach((person, m) => {
        person.group.position.x = members.length === 1 ? 0 : [-0.55, 0.55][m];
        person.group.scale.setScalar(0.86);
        people.add(person.group);
      });
      return { team, people, members, height, x, shown: 0, at: -99 };
    });
    if (steps[0]) steps[0].cup = makeCup(steps[0].people);
    paint();
  }

  function makeCup(parent) {
    const cup = new THREE.Group();
    const profile = [
      [0.0, 0],
      [0.2, 0],
      [0.2, 0.06],
      [0.06, 0.12],
      [0.05, 0.26],
      [0.2, 0.36],
      [0.27, 0.52],
      [0.29, 0.74],
      [0.25, 0.74],
      [0.0, 0.5],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const gold = track(
      new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.18, side: THREE.DoubleSide }),
    );
    gold.color.set('#FFC93C');
    add(
      cup,
      geometry('cup', () => new THREE.LatheGeometry(profile, 40)),
      gold,
    );
    const handle = geometry('handle', () => new THREE.TorusGeometry(0.13, 0.026, 10, 28));
    add(cup, handle, gold, [0.3, 0.56, 0]);
    add(cup, handle, gold, [-0.3, 0.56, 0]);
    cup.position.set(0, 0, 0.62);
    cup.scale.setScalar(1.25);
    parent.add(cup);
    return cup;
  }

  /* ---- State ---- */
  let view = 'play';
  let share = 0.4;
  let focusId = null;
  let clock = 0;
  let viewTime = 0;
  let last = 0;
  let frame = 0;
  let running = false;
  let disposed = false;
  let stillFrame = 0;
  let pose = null;
  const closeLight = new THREE.PointLight(0xffffff, 0, 8, 1.6);
  scene.add(closeLight);
  const spotAt = { x: 0, z: 0 };

  function paint() {
    themed.forEach(({ material, key: name, shade }) =>
      material.color.copy(palette[name]).multiplyScalar(shade),
    );
    for (const seat of seats.values()) {
      seat.buttonMaterial.color.copy(palette.secondary);
      seat.buttonMaterial.emissive.copy(palette.secondary);
      seat.drawn = '';
    }
  }

  /** Where a table stands: a gentle arc, or the staircase for the scores. */
  function placeFor(index) {
    const x = (index - (teams.length - 1) / 2) * SEAT_WIDTH;
    const bend = view === 'scores' ? 0 : Math.min(0.035, 0.5 / (teams.length * SEAT_WIDTH));
    return { x, z: x * x * bend * 0.6, turn: -x * bend * 0.9 };
  }

  const rowWidth = () => Math.max(3.4, teams.length) * SEAT_WIDTH;

  /** Distance at which something this wide and tall fits the part of the screen it gets. */
  function distanceFor(width, height, part = 1) {
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return Math.max(width / (2 * half * camera.aspect), height / (2 * half * part));
  }

  /** `drop` moves the subject down the screen (0.5 = to the bottom edge), `side` to the right. */
  function wantedPose() {
    const seat = focusId && seats.get(focusId);
    if (view === 'ceremony') {
      const step = steps[revealed - 1];
      if (step && viewTime - step.at < 3.4 && revealed <= 3) {
        const y = step.height + 1.45;
        const d = distanceFor(4.6, 5.2);
        return { eye: [step.x * 0.7, y + 0.5, d], look: [step.x, y, 0], drop: 0.15, side: 0 };
      }
      const d = distanceFor(10, 7.8);
      return {
        eye: [Math.sin(clock * 0.16) * 1.6, 3.2, d],
        look: [0, 2.5, 0],
        drop: 0.13,
        side: 0,
      };
    }
    if (seat && view !== 'scores' && view !== 'solo') {
      const { x, z } = seat.group.position;
      const wide = camera.aspect > 1.15;
      const d = distanceFor(wide ? 5.6 : 2.7, 3.7);
      return {
        eye: [x * 0.82, 2.3, z + d],
        look: [x, 1.75, z],
        drop: wide ? 0.02 : 0.14,
        side: wide && view !== 'intro' ? -0.2 : wide ? -0.17 : 0,
      };
    }
    if (view === 'scores') {
      const d = distanceFor(rowWidth() + 1, 7.6, 0.86) + 0.5;
      return { eye: [0, 4.2, d], look: [0, 2.9, 0], drop: 0.06, side: 0 };
    }
    if (view === 'solo') {
      const d = distanceFor(2.5, 3.0);
      return { eye: [0, 2.2, d], look: [0, 1.46, 0], drop: 0, side: 0 };
    }
    // The ends of a long row curve towards the camera, so step back by as much.
    const d = distanceFor(rowWidth(), 3.15, share) + placeFor(teams.length - 1).z;
    return { eye: [0, 3.0, d], look: [0, 1.42, 0], drop: 0.5 - share / 2, side: 0 };
  }

  function placeCamera(delta) {
    const want = wantedPose();
    const goal = [...want.eye, ...want.look, want.drop, want.side];
    const ease = still || !pose ? 1 : 1 - Math.exp(-delta * (focusId ? 4.2 : 2.6));
    pose = pose ? pose.map((value, i) => value + (goal[i] - value) * ease) : goal;
    const sway = still || view === 'solo' ? 0 : Math.sin(clock * 0.22) * 0.22;
    camera.position.set(pose[0] + sway, pose[1], pose[2]);
    camera.lookAt(pose[3], pose[4], pose[5]);
    const { width: w, height: h } = size;
    camera.setViewOffset(w, h, -pose[7] * w, -pose[6] * h, w, h);
  }

  function moveSeats(delta) {
    const glide = still ? 1 : 1 - Math.exp(-delta * 3.2);
    const order = view === 'scores' ? ranked() : teams;
    const scores = teams.map((team) => Number(team.score) || 0);
    const low = Math.min(...scores);
    const span = Math.max(...scores) - low;
    const anyBuzz = [...seats.values()].some((seat) => clock - seat.buzzAt < 1.6);

    teams.forEach((team, i) => {
      const seat = seats.get(team.id);
      const { x, z, turn } = placeFor(order.indexOf(team));
      const { position, rotation } = seat.group;
      const step = seat.placed ? glide : 1;
      seat.placed = true;
      position.x += (x - position.x) * step;
      position.z += (z - position.z) * step;
      rotation.y += (turn - rotation.y) * step;

      // The staircase waits a moment, then grows from last place to first.
      let lift = 0;
      if (view === 'scores') {
        const share01 = span ? (scores[i] - low) / span : 0;
        const wait = 0.5 + (teams.length - 1 - order.indexOf(team)) * 0.16;
        lift = (0.2 + share01 * 2.5) * smooth(clamp01((viewTime - wait) / 0.5));
      }
      seat.lift += (lift - seat.lift) * (still ? 1 : 1 - Math.exp(-delta * 4));
      position.y = 0.25 + seat.lift;
      seat.column.visible = seat.lift > 0.02;
      seat.column.scale.y = Math.max(0.01, seat.lift);
      seat.column.position.y = -seat.lift / 2;

      const wanted = view === 'lobby' && !team.connected ? 0 : 1;
      if (wanted && seat.here < 0.05 && view === 'lobby') seat.joyUntil = clock + 2.2;
      seat.here += (wanted - seat.here) * (still ? 1 : 1 - Math.exp(-delta * 7));
      seat.people.visible = seat.here > 0.03;
      seat.people.position.y = (seat.here - 1) * 1.7;

      const sinceBuzz = clock - seat.buzzAt;
      const joy = clock < seat.joyUntil;
      const sad = clock < seat.sadUntil;
      const first = view === 'scores' && viewTime > 1.4 && scores[i] === low + span && span > 0;
      const waving = view === 'intro' && focusId === team.id;
      const buzzed = team.buzzed || sinceBuzz < 0.4;
      seat.members.forEach((person, m) => {
        let options = { speed: 7 };
        person.lookTarget = Math.sin(clock * 0.6 + i * 2 + m * 3) * 0.26;
        if (joy || first || waving) {
          person.target = POSES.cheer;
          person.lookTarget = 0;
          options = {
            speed: 12,
            happy: 1,
            bounce: Math.abs(Math.sin(clock * 6.5 + m * 0.8)) * (first ? 0.07 : 0.2),
          };
        } else if (sad) {
          person.target = POSES.rest;
          person.lookTarget = 0;
          options = { speed: 5, sad: 1 };
        } else if (buzzed && m === 0) {
          // The hand comes down on the buzzer, then goes up until the buzz is cleared.
          person.target = sinceBuzz < 0.6 ? POSES.slam : POSES.raise;
          person.lookTarget = 0;
          options = {
            speed: sinceBuzz < 0.6 ? 26 : 13,
            bounce: 0.12 * Math.exp(-Math.max(0, sinceBuzz) * 6),
          };
        } else if (buzzed) {
          person.lookTarget = -0.6;
          person.target = POSES.rest;
        } else {
          person.target = (i + m + Math.floor(clock / 7)) % 3 === 0 ? POSES.think : POSES.rest;
          if (anyBuzz) person.target = POSES.rest;
        }
        movePerson(person, delta, clock, options);
      });
      seat.button.scale.y = buzzed && sinceBuzz < 0.9 ? 0.45 : 1;
      seat.buttonMaterial.emissiveIntensity = buzzed ? 2.2 : 0.3;
      drawFront(
        team,
        seat,
        joy && view !== 'intro' && view !== 'lobby' ? 'win' : buzzed ? 'buzz' : 'idle',
      );
    });
  }

  function moveWinners(delta) {
    steps.forEach((step, i) => {
      const on = revealed <= i + 1;
      step.shown += ((on ? 1 : 0) - step.shown) * (still ? 1 : 1 - Math.exp(-delta * 6));
      step.people.visible = step.shown > 0.02;
      step.people.scale.setScalar(Math.max(0.001, step.shown));
      step.members.forEach((person, m) => {
        person.target = POSES.cheer;
        const calm = viewTime - step.at > 5 && i > 0;
        if (calm) {
          const beat = Math.sin(clock * 14 + m * 2) * 0.17;
          person.target = POSES.holdClap.map((value, k) => (k % 3 === 1 ? value + beat : value));
        }
        person.lookTarget = calm ? -Math.sign(step.x) * 0.4 : 0;
        movePerson(person, delta, clock, {
          speed: calm ? 22 : 10,
          happy: 1,
        });
        // They jump with their legs, so the whole figure moves.
        person.group.position.y = calm ? 0 : Math.abs(Math.sin(clock * 6.2 + m * 0.8 + i)) * 0.2;
      });
      if (step.cup) {
        step.cup.rotation.y = clock * 0.9;
      }
    });
  }

  function update(delta) {
    clock += delta;
    viewTime += delta;
    const ceremony = view === 'ceremony';
    cast.visible = !ceremony;
    podium.visible = ceremony;
    const width = ceremony ? 7 : view === 'solo' ? 2.4 : rowWidth() / 2 + 1.6;
    platform = { width, depth: ceremony ? 3.6 : view === 'solo' ? 1.9 : 3.4 };
    base.position.z = -0.3;
    base.scale.set(platform.width, 1, platform.depth);
    if (ceremony) moveWinners(delta);
    else moveSeats(delta);
    placeCamera(delta);

    /* The set dims around whoever has the floor. */
    const seat = focusId && seats.get(focusId);
    const step = ceremony ? steps[revealed - 1] : null;
    const waiting = ceremony && revealed > 1;
    const dim = waiting ? 0.42 : seat && view !== 'intro' ? 0.62 : 1;
    const ease = still ? 1 : 1 - Math.exp(-delta * 4);
    key.position.set(4.5, 12, 11);
    key.target.position.set(0, 1.2, 0);
    key.angle = Math.min(0.95, 0.45 + rowWidth() * 0.02);
    key.intensity += (420 * dim - key.intensity) * ease;
    rimA.position.set(-9.5, 6, 6);
    rimB.position.set(9.5, 6, 6);
    rimA.intensity = 50 * dim;
    rimB.intensity = 45 * dim;
    scene.environmentIntensity += (0.38 * dim - scene.environmentIntensity) * ease;
    wallMaterial.uniforms.level.value += (dim - wallMaterial.uniforms.level.value) * ease;

    const lit = seat || (step && revealed <= 3);
    if (seat) Object.assign(spotAt, { x: seat.group.position.x, z: seat.group.position.z - 0.4 });
    else if (step) Object.assign(spotAt, { x: step.x, z: 0 });
    moveSpots(delta, Boolean(lit) && view !== 'solo', spotAt, step ? step.height + 1.2 : 1.7, 20);
    closeLight.position.set(spotAt.x, 3.4, spotAt.z + 2.6);
    closeLight.color.copy(palette.text);
    closeLight.intensity += ((lit ? 5 : 0) - closeLight.intensity) * ease;

    moveConfetti(delta, clock);
  }

  function loop(now) {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    const raw = Math.max(0, now - last) / 1000;
    last = now;
    kit.watchSpeed(raw);
    update(Math.min(raw, 0.05));
    kit.draw();
  }

  function requestStill() {
    if (!still || stillFrame || disposed) return;
    stillFrame = requestAnimationFrame(() => {
      stillFrame = 0;
      for (let i = 0; i < 12; i += 1) update(0.05);
      kit.draw();
    });
  }

  function setColors(next) {
    kit.setColors(next);
    paint();
    if (view === 'ceremony') {
      const at = revealed;
      buildPodium();
      revealed = at;
    }
    requestStill();
  }

  setColors(colors);
  document.fonts
    ?.load(`800 64px ${FONT}`, 'Team')
    .then(() => {
      paint();
      requestStill();
    })
    .catch(() => {});

  return {
    resize(width, height) {
      kit.resize(width, height);
      pose = null;
      requestStill();
    },
    setColors,
    /** A picture to stand behind the tables, or nothing for the curtain. */
    setBackdrop: (src) => kit.setBackdrop(src, requestStill),
    /** `{ id, name, kind, members, photo, look, score, connected, buzzed }` per team, in table order. */
    setTeams(next) {
      const ids = new Set(next.map((team) => team.id));
      for (const [id, seat] of seats) {
        if (ids.has(id)) continue;
        cast.remove(seat.group);
        seats.delete(id);
      }
      next.forEach((team, i) => {
        const look = team.look ?? i;
        let seat = seats.get(team.id);
        if (seat && (seat.players !== membersOf(team).join() || seat.look !== look)) {
          cast.remove(seat.group);
          seat = null;
        }
        if (!seat) {
          seat = makeSeat(team, look);
          seats.set(team.id, seat);
          seat.here = view === 'lobby' && !team.connected ? 0 : 1;
          paint();
        }
        if (seat.photoSrc !== (team.photo || '')) loadPhoto(seat, team.photo);
      });
      teams = next;
      requestStill();
    },
    setView(next) {
      if (next === view) return;
      view = next;
      viewTime = 0;
      if (next === 'ceremony') buildPodium();
      requestStill();
    },
    /** How much of the screen, from the bottom, the tables may use. */
    setShare(next) {
      share = next;
      kit.wallMaterial.uniforms.wordsFrom.value = next;
      requestStill();
    },
    setFocus(id) {
      focusId = id;
      requestStill();
    },
    buzz(id) {
      const seat = seats.get(id);
      if (seat) seat.buzzAt = clock;
      requestStill();
    },
    cheer(id) {
      const seat = seats.get(id);
      if (!seat) return;
      seat.joyUntil = clock + 3;
      seat.sadUntil = -99;
      if (!still) burst(seat.group.position.x, 2.6, seat.group.position.z - 0.4, 0.75);
      requestStill();
    },
    sigh(id) {
      const seat = seats.get(id);
      if (!seat) return;
      seat.sadUntil = clock + 2.4;
      seat.joyUntil = -99;
      requestStill();
    },
    /** Brings the team in this place (3, 2, then 1) onto the podium. */
    reveal(place) {
      const step = steps[place - 1];
      revealed = place;
      if (!step) return;
      step.at = viewTime;
      if (!still) burst(step.x, step.height + 1.6, -0.6, place === 1 ? 1.25 : 0.6);
      requestStill();
    },
    /** One more shower of confetti over the podium. */
    shower() {
      if (!still) burst((Math.random() - 0.5) * 4, 3.4, -0.6, 1.25);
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
      kit.dispose();
    },
  };
}
