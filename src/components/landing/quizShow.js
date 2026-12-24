import * as THREE from 'three';
import { POSES } from '../stage/figures.js';
import { PLAYERS } from '../stage/people.js';
import { createSeats } from '../stage/seats.js';
import {
  createBubble,
  createLaptop,
  createPhones,
  createScreen,
  createStage,
} from '../stage/setPieces.js';
import { clamp01, loft, ramp, rise, smooth } from '../stage/shapes.js';
import { FONT } from '../stage/type.js';
import { createPictures } from './boardPictures.js';
import { PRELUDE, typedAt } from './story.js';

/**
 * The live round on the set: a quiz master on a podium in front of the big
 * screen, with three team tables on each side. A team buzzes, answers and wins
 * the confetti, and the scene holds there. `setMode` rearranges it for each
 * close-up on the page, and `setPrelude` tells what comes before the round.
 */

export const STAGE = { width: 7.2, height: 0.36 };
const BUZZ = 3.2;
const ANSWER = 4.0;
const CORRECT = 5.6;
// The round stops here, on the winner's celebration.
const HOLD = 9.4;

const ROUNDS = [
  { lines: ['Which city has', 'the Colosseum?'], answer: 'Rome' },
  { lines: ['What is the capital', 'of Japan?'], answer: 'Tokyo' },
  { lines: ['How many legs', 'does a spider have?'], answer: 'Eight' },
  { lines: ['Which metal is liquid', 'at room temperature?'], answer: 'Mercury' },
];

// Where each table stands, outwards from the podium: x, z and turn.
const TABLES = [
  [2.4, 0.85, 0.2],
  [4.12, 1.6, 0.4],
  [5.62, 2.75, 0.52],
];
const PODIUM = { height: 0.3, z: -0.5 };
const FIRST_WINNER = 5;
// Team 1 leads by three until the opening answer puts Team 6 on 46.
const START_SCORES = [33, 30, 30, 10, 30, 30];
const OPENING_POINTS = 16;
const POINTS = 10;
// How long after the opening answer the board names the winner, and the desks rise.
const WINNER_AFTER = 1.5;
const RISE_AFTER = 2.1;
// Deep enough for a desk and its players to be gone.
const SUNK = 2.9;

const joinedAt = (index) => PRELUDE.join + 0.7 + index * PRELUDE.joinEvery;
// The tables come up from the middle of the stage outwards, two at a time.
const fromMiddle = (index) => (index < 3 ? 2 - index : index - 3);
const deskAt = (index) => PRELUDE.theme - 0.05 + fromMiddle(index) * 0.16;

// Told by scrolling, the round waits in one of these parts and plays only that one.
const PARTS = {
  question: { from: 0, until: BUZZ - 0.5, phase: 'question' },
  buzz: { from: BUZZ - 0.4, until: CORRECT - 0.05, phase: 'question', endsAs: 'buzz' },
  correct: { from: CORRECT - 0.02, until: HOLD, phase: 'buzz', endsAs: 'correct' },
};
const PART_NAMES = Object.keys(PARTS);

const pop = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);

export function createQuizShow(arena, { still = false } = {}) {
  const { scene, palette, track, mats, mesh } = arena;
  const { figures, ...players } = createSeats(arena);
  const pictures = createPictures(arena);
  let font = FONT;
  createStage(arena, STAGE);

  const screen = createScreen(arena, { width: 6.9, height: 3.35 });
  screen.group.position.set(0, 5.05, -2.5);
  scene.add(screen.group);

  /* ---- The teams ---- */

  const phones = createPhones(arena);
  const hitShape = track(new THREE.BoxGeometry(1.75, 2.7, 1.2));
  const hitMaterial = track(new THREE.MeshBasicMaterial({ visible: false }));
  const seats = PLAYERS.map((faces, i) => {
    const side = i < 3 ? -1 : 1;
    const [x, z, turn] = TABLES[fromMiddle(i)];
    const seat = players.makeSeat({ faces }, i);
    seat.group.position.set(side * x, STAGE.height, z);
    seat.group.rotation.y = -side * turn;
    scene.add(seat.group);
    const hit = new THREE.Mesh(hitShape, hitMaterial);
    hit.position.set(0, 1.35, -0.2);
    hit.userData.seat = i;
    seat.group.add(hit);
    seat.group.updateMatrixWorld();
    const phone = phones.make();
    scene.add(phone);
    return Object.assign(seat, {
      name: `Team ${i + 1}`,
      score: START_SCORES[i],
      spot: seat.group.localToWorld(new THREE.Vector3(-0.42, 0, -0.45)),
      buzzer: seat.group.localToWorld(new THREE.Vector3(-0.58, 1.31, 0.1)),
      hit,
      phone,
      up: 1,
    });
  });
  const names = seats.map(({ name }) => name);

  /* ---- The quiz master's podium, centre stage ---- */

  const podium = new THREE.Group();
  podium.position.set(0, STAGE.height, PODIUM.z);
  scene.add(podium);
  mesh(new THREE.CylinderGeometry(1.24, 1.3, PODIUM.height, 72), mats.stage, podium, [
    0,
    PODIUM.height / 2,
    0,
  ]);
  for (const [radius, thick, material, y] of [
    [1.25, 0.024, mats.trim, PODIUM.height],
    [1.32, 0.018, mats.strip, 0.03],
  ]) {
    const shape = new THREE.TorusGeometry(radius, thick, 10, 96).rotateX(Math.PI / 2);
    mesh(shape, material, podium, [0, y, 0], false);
  }
  const host = figures.makePerson({
    skin: '#D9A27C',
    hair: '#4A2C1E',
    style: 'quiff',
    glasses: true,
    host: true,
  });
  host.group.position.set(-0.42, PODIUM.height, 0);
  podium.add(host.group);

  const stand = new THREE.Group();
  stand.position.set(0.62, PODIUM.height, 0.3);
  stand.rotation.y = -0.16;
  podium.add(stand);
  const foot = [
    [0, 0.3, 0.24],
    [0.05, 0.28, 0.22],
    [0.35, 0.1, 0.09],
    [0.8, 0.09, 0.08],
    [0.98, 0.22, 0.17],
    [1.0, 0.24, 0.18],
  ];
  mesh(loft(foot, { around: 32 }), mats.body, stand);
  const plate = new THREE.CylinderGeometry(0.62, 0.62, 0.05, 48).scale(1, 1, 0.62);
  mesh(plate, mats.trim, stand, [0, 1.02, 0]);
  const laptop = createLaptop(arena);
  laptop.group.position.set(0, 1.045, -0.02);
  stand.add(laptop.group);

  const bubble = createBubble(arena);
  scene.add(bubble.group);

  /* ---- The round ---- */

  const story = { time: 0, round: 0, winner: FIRST_WINNER, phase: 'question', points: 0 };
  const events = {};
  let mode = 'round';
  let modeTime = 0;
  let slide = 0;
  let grown = 1;
  let asked = null;
  // Before the round: { time, themes, chosen, slide, leave }. A `slide` number shows that
  // kind of question instead, null the scene that belongs to the time. `leave` runs from
  // 0, the opening with everybody on stage, to 1, the empty stage the story starts on.
  let prelude = null;
  // Which of PARTS the scrolling is at, or null when the round plays through.
  let part = null;
  // Whether the desks rise on pillars once the winner is known, and how far they have.
  let hasPillars = false;
  let raised = 0;
  // When everybody was last asked to cheer, by the clock.
  let cheerAt = -99;
  let clock = 0;
  // The round a visitor plays along with (see `setLive`), or null, and when its step began.
  let live = null;
  let liveAt = 0;

  const isOpening = () => story.round === 0 && story.winner === FIRST_WINNER;
  const winnerOf = () => seats[story.winner];

  function nextRound(winner) {
    Object.assign(story, { time: 0, round: story.round + 1, winner, phase: 'question' });
    asked = null;
  }

  function givePoints() {
    story.points = isOpening() ? OPENING_POINTS : POINTS;
    winnerOf().score += story.points;
  }

  function enter(phase) {
    story.phase = phase;
    if (phase === 'buzz') events.onBuzz?.(winnerOf(), asked);
    if (phase === 'correct') {
      givePoints();
      events.onCorrect?.(winnerOf(), asked);
    }
  }

  /* ---- The big screen ---- */

  let drawnBoard = '';
  function show(key, name, ...details) {
    if (drawnBoard === key) return;
    drawnBoard = key;
    pictures.show(screen.picture, name, ...details);
  }

  /** Standings before and after the last answer, with the winner climbing between them. */
  function showScores() {
    const amount = Math.round(grown * 90) / 90;
    const winner = winnerOf();
    const before = (seat) => seat.score - (seat === winner ? story.points : 0);
    const old = [...seats].sort((a, b) => before(b) - before(a));
    const now = [...seats].sort((a, b) => b.score - a.score);
    const top = now[0].score;
    const rows = seats.map((seat) => {
      const y = old.indexOf(seat) + (now.indexOf(seat) - old.indexOf(seat)) * amount;
      const score = before(seat) + (seat.score - before(seat)) * amount;
      return {
        name: seat.name,
        place: Math.round(y) + 1,
        score: String(Math.round(score)),
        part: 0.34 + 0.66 * (score / top),
        y,
        isMine: seat === winner,
      };
    });
    show(`scores${amount}${story.round}${story.winner}`, 'scores', rows);
  }

  function showPrelude() {
    const { time, themes, chosen, leave = 1 } = prelude;
    const [round] = ROUNDS;
    if (prelude.slide !== null) {
      slide = prelude.slide;
      show(`slide${slide}`, 'slide', slide, round);
    } else if (leave < 0.45 || time < 0) show('title', 'title');
    else if (time < PRELUDE.theme) {
      // Drawn anew only when there is another letter, or the next piece of the sweep.
      const step = Math.floor(Math.min(time, PRELUDE.design + 0.85) * 24) / 24;
      show(`draft${step}`, 'draft', step, round);
    } else if (time < PRELUDE.join) show(`themes${chosen}`, 'themes', themes, chosen);
    else {
      const count = seats.filter((_, i) => time >= joinedAt(i)).length;
      show(`join${count}`, 'joining', names, count);
    }
  }

  function showRound(phase) {
    const round = ROUNDS[story.round % ROUNDS.length];
    const winner = winnerOf();
    const key = `${phase}${story.round}${story.winner}`;
    if (phase === 'scores') showScores();
    else if (phase === 'slide') show(`slide${slide}`, 'slide', slide, ROUNDS[0]);
    else if (phase === 'question') show(key, 'question', round, (story.round % 9) + 1);
    else if (phase === 'buzz') show(key, 'buzzed', round, winner.name);
    else if (phase === 'correct')
      show(key, 'correct', round, `${story.points} points to ${winner.name}`);
    else show(key, 'winner', winner.name, `${winner.score} points`);
  }

  /** The board while a visitor plays along. */
  function showLive() {
    const { step, number, round, press, scores, seconds } = live;
    const by = press?.team >= 0 ? seats[press.team].name : 'You';
    const key = `live${step}${number}`;
    if (step === 'idle') show(key, 'invite');
    else if (step === 'ready') show(key, 'number', number);
    else if (step === 'open') show(key, 'question', round, number);
    else if (step === 'first') show(key, 'buzzed', round, by, number, press.seconds);
    else if (step === 'answer') {
      let note = 'Did you have it?';
      if (press.team >= 0) note = press.isRight ? `10 points to ${by}` : `${by} got it wrong`;
      show(key, press.team >= 0 && press.isRight ? 'correct' : 'answer', round, note);
    } else if (step === 'cheer') show(key, 'correct', round, '10 points to you');
    else {
      const best = Math.max(scores.you, ...scores.teams);
      const top = names.filter((_, i) => scores.teams[i] === best);
      if (scores.you === best) top.unshift('You');
      if (!best) show(key, 'answer', { answer: 'No points!' }, 'Tough crowd tonight');
      else show(key, 'winner', top.length > 1 ? 'A tie!' : top[0], `${best} points`);
    }
    screen.setClock(step === 'open' && !still ? clamp01(1 - (clock - liveAt) / seconds) : 1);
  }

  /* ---- Who is on stage ---- */

  /**
   * How far up a team's desk is, 0 to 1, how long ago its players came, and how far they
   * have ducked behind it to leave.
   */
  function presence(i) {
    if (!prelude) return { desk: 1, since: 99, isHere: true };
    const { time, leave = 1 } = prelude;
    // First the players duck behind their desk, and only then it goes down.
    const start = 0.03 + fromMiddle(i) * 0.06;
    const gone = rise(leave, start + 0.15, start + 0.45);
    const desk = Math.max(1 - gone, rise(time, deskAt(i), deskAt(i) + 0.55));
    if (gone < 1)
      return {
        desk,
        since: 99,
        isHere: true,
        isOpening: true,
        duck: rise(leave, start, start + 0.2),
      };
    const since = time - joinedAt(i);
    return { desk, since, isHere: since >= 0 };
  }

  const way = new THREE.Vector3();
  /** The team's phone flies from the audience onto the desk and becomes its buzzer. */
  function flyPhone(seat, i) {
    const isDue = prelude && !live;
    const along = isDue ? ramp(prelude.time, joinedAt(i) - 0.85, joinedAt(i)) : 0;
    const { phone, buzzer } = seat;
    phone.visible = along > 0 && along < 1;
    if (!phone.visible) return;
    const t = along * along * (2 - along);
    way.set(buzzer.x * 1.15, 1.9, 10.5).lerp(buzzer, t);
    way.y += Math.sin(t * Math.PI) * 2.1;
    phone.position.copy(way);
    phone.rotation.set(-t * 1.35, t * Math.PI * 4, (1 - t) * 0.4);
    phone.scale.setScalar(1.35 - t * t * 0.95);
  }

  /**
   * What a team does right now: how its players `act`, the colour its desk is `lit` in,
   * the `tone` and `gain` on its front (or nothing at all, if `isBlank`), and how the
   * desk and its players come and go.
   */
  function momentOf(seat, i, now) {
    if (live) return liveMoment(seat, i);
    const { t, phase, buzzed, correct } = now;
    if (prelude) {
      const here = presence(i);
      const { since, isHere, isOpening: isTitle } = here;
      const cheers = clock - cheerAt;
      const isNew = !isTitle && since >= 0 && since < 0.8;
      let act = !isTitle && since < 1.7 ? { mood: 'cheer', since, jumps: 1.6 } : {};
      if (isTitle && cheers < 5) act = { mood: 'cheer', since: cheers, jumps: 4.4 };
      const tone = isNew ? 'win' : isHere ? 'idle' : 'away';
      return {
        ...here,
        act,
        tone,
        lit: isNew ? palette.success : null,
        hideScore: true,
        // The letters of the show's name stand in front, and half a name reads badly.
        isBlank: isTitle,
      };
    }
    const winner = winnerOf();
    const mine = seat === winner;
    const toward = Math.sign(winner.spot.x - seat.spot.x);
    if (mine && correct)
      return {
        act: { mood: 'cheer', since: phase === 'scores' ? 9 : t - CORRECT, jumps: 2.6 },
        lit: palette.success,
        tone: 'win',
        gain: phase === 'correct' && t < CORRECT + 1.5 ? `+${story.points}` : '',
      };
    if (mine && buzzed)
      return {
        act: {
          mood: 'buzz',
          since: Math.max(0, t - BUZZ),
          talk: t > ANSWER && t < ANSWER + 1.1 ? 1 : 0,
        },
        lit: palette.secondary,
        tone: 'buzz',
        thud: Math.exp(-(t - BUZZ) * 5),
      };
    if (correct) return { act: { mood: t < HOLD - 0.4 ? 'clap' : 'idle', toward } };
    return { act: buzzed ? { toward } : {} };
  }

  /** The same in the round that a visitor plays along with. */
  function liveMoment(seat, i) {
    const { step, press, scores } = live;
    const since = clock - liveAt;
    const isIt = press?.team === i;
    const toward = press?.team >= 0 ? Math.sign(seats[press.team].spot.x - seat.spot.x) : 0;
    if (step === 'done') {
      const best = Math.max(...scores.teams, scores.you);
      const won = best > 0 && scores.teams[i] === best;
      return won
        ? { act: { mood: 'cheer', since, jumps: 4 }, lit: palette.success, tone: 'win' }
        : { act: { mood: since < 4 ? 'clap' : 'idle' } };
    }
    if (step === 'first' && isIt)
      return {
        act: { mood: 'buzz', since, talk: since > 0.9 && since < 1.9 ? 1 : 0 },
        lit: palette.secondary,
        tone: 'buzz',
        thud: Math.exp(-since * 5),
      };
    if (step === 'answer' && isIt)
      return press.isRight
        ? {
            act: { mood: 'cheer', since, jumps: 2.2 },
            lit: palette.success,
            tone: 'win',
            gain: since < 1.4 ? '+10' : '',
          }
        : { act: { mood: 'sad', since } };
    if (step === 'cheer' || (step === 'answer' && press.isRight && press.team >= 0))
      return { act: { mood: 'clap', toward } };
    return { act: press ? { toward } : {} };
  }

  function moveTeams(delta, now) {
    const ease = (rate) => (still ? 1 : 1 - Math.exp(-delta * rate));
    const scoreOf = (seat, i) => (live ? live.scores.teams[i] : seat.score);
    const all = seats.map(scoreOf);
    const best = Math.max(...all);
    const least = Math.min(...all);
    seats.forEach((seat, i) => {
      const {
        act,
        lit = null,
        tone = 'idle',
        gain = '',
        thud = 0,
        hideScore = false,
        isBlank = false,
        desk = 1,
        since = 99,
        isHere = true,
        duck = 0,
      } = momentOf(seat, i, now);
      const score = all[i];
      const share = best > least ? (score - least) / (best - least) : 0;
      seat.lift = raised * (0.12 + share * 1.45);
      const jolt = still ? 0 : thud * 0.09;
      seat.group.position.y = STAGE.height + seat.lift + jolt - (1 - desk) * SUNK;
      seat.group.visible = desk > 0.03;
      const leads = score === best;
      seat.desk.raise(seat.lift, leads ? palette.primary : palette.raised, leads ? 0.8 : 1.5);
      flyPhone(seat, i);
      players.act(seat, delta, clock, act);
      // Players spring up from behind their table, one just after the other.
      seat.members.forEach((person, m) => {
        const arrived = isHere ? pop(clamp01((since - m * 0.12) / 0.5)) * (1 - duck) : 0;
        person.group.visible = arrived > 0;
        person.group.position.y = 0.05 - (1 - arrived) * 1.9;
      });
      if (lit) seat.tint = lit;
      seat.on += ((lit ? 1 : 0) - seat.on) * ease(14);
      seat.desk.light(seat.on, seat.tint || palette.secondary, isHere ? 1 : 0.5, seat.own);
      players.drawFront(seat, { name: isBlank ? '' : seat.name, score, hideScore }, { tone, gain });
    });
  }

  function moveHost(delta, { t, buzzed, correct }) {
    if (live) {
      moveLiveHost(delta);
      return;
    }
    const winner = winnerOf();
    const cheering = (correct && mode === 'round') || clock - cheerAt < 4.4;
    const isTitle = prelude && (prelude.leave ?? 1) < 0.45;
    const isTyping = prelude && !isTitle && prelude.time < PRELUDE.design;
    const isShowing = prelude && !isTitle && !isTyping;
    let pose = POSES.hostTalk;
    if (cheering) pose = POSES.hostCheer;
    else if (mode === 'master' || isTyping) pose = POSES.hostDesk;
    else if (isShowing || mode === 'board' || mode === 'scores') pose = POSES.hostPoint;
    else if (!prelude && buzzed) pose = POSES.hostListen;
    else if (!prelude && t < 2.4) pose = POSES.hostPoint;
    host.target = pose;
    const towards = Math.sign(winner.spot.x);
    host.lookTarget = Math.sin(clock * 0.7) * 0.25;
    if (!prelude && buzzed) host.lookTarget = towards * 0.6;
    else if (!prelude && cheering) host.lookTarget = towards * 0.35;
    else if (mode === 'master' || isTyping) host.lookTarget = 0.5;
    const speaks = !prelude && mode === 'round' && t > 0 && (t < 2.6 || correct);
    const since = prelude ? clock - cheerAt : t - CORRECT;
    figures.movePerson(host, delta, clock, {
      talk: speaks && t < CORRECT + 1.3 ? 1 : 0,
      happy: cheering ? 0.7 : 0,
      bounce: cheering ? Math.abs(Math.sin(since * 6)) * 0.08 * clamp01((2.2 - since) * 2) : 0,
      speed: 7,
    });
  }

  /** The quiz master asks, points at whoever was first and is glad about a right answer. */
  function moveLiveHost(delta) {
    const { step, press } = live;
    const since = clock - liveAt;
    const isGlad = step === 'cheer' || step === 'done' || (step === 'answer' && press.isRight);
    const asks = step === 'open' && since < 2.2;
    host.target = POSES.hostTalk;
    if (isGlad && since < 3.4) host.target = POSES.hostCheer;
    else if (step === 'first') host.target = POSES.hostListen;
    else if (asks || step === 'idle') host.target = POSES.hostPoint;
    const at = press?.team >= 0 ? Math.sign(seats[press.team].spot.x) * 0.6 : 0;
    host.lookTarget = press ? at : Math.sin(clock * 0.7) * 0.2;
    figures.movePerson(host, delta, clock, {
      talk: asks || (step === 'ready' && since < 1) ? 1 : 0,
      happy: isGlad ? 0.7 : 0,
      bounce: isGlad ? Math.abs(Math.sin(since * 6)) * 0.08 * clamp01((2.2 - since) * 2) : 0,
      speed: 7,
    });
  }

  let bubbles = 1;
  function moveBubble(delta, at) {
    const isTold = mode === 'round' && !live;
    bubbles += ((isTold ? 1 : 0) - bubbles) * (1 - Math.exp(-delta * 10));
    const winner = winnerOf();
    const said = prelude ? 0 : pop(ramp(story.time, ANSWER, ANSWER + 0.32));
    // It has been read once the board names the winner.
    const over = ramp(story.time, CORRECT + WINNER_AFTER + 0.2, CORRECT + WINNER_AFTER + 0.45);
    bubble.show(said * (1 - over) * clamp01(bubbles));
    const { x, z } = winner.spot;
    bubble.group.position.set(x, STAGE.height + 2.72 + Math.sin(clock * 1.7) * 0.025, z + 0.3);
    bubble.group.lookAt(at.x, bubble.group.position.y + 0.2, at.z);
  }

  /* ---- Together ---- */

  function update(delta, now, eye) {
    clock = now;
    figures.clock.value = now;
    modeTime += delta;
    if (mode === 'round' && !prelude && !live) {
      story.time = Math.min(part ? PARTS[part].until : HOLD, story.time + delta);
    }
    if (story.phase === 'question' && story.time >= BUZZ) enter('buzz');
    if (story.phase === 'buzz' && story.time >= CORRECT) enter('correct');
    // Close-ups borrow a moment of the round; the round itself is untouched.
    const t = mode === 'buzzer' ? Math.min(BUZZ - 0.8 + modeTime, BUZZ + 0.7) : story.time;
    let { phase } = story;
    if (mode === 'buzzer') phase = t < BUZZ ? 'question' : 'buzz';
    else if (mode === 'board') phase = 'slide';
    else if (mode === 'scores') phase = 'scores';
    const correct = !prelude && (phase === 'correct' || phase === 'scores');
    const buzzed = !prelude && phase === 'buzz';
    const past = story.time - CORRECT;
    // Waits for the camera to arrive before the scores move.
    grown = smooth(clamp01((modeTime - 0.8) / 1.3));

    if (live) showLive();
    else if (prelude) showPrelude();
    else if (phase === 'correct' && isOpening() && past > WINNER_AFTER) showRound('winner');
    else showRound(phase);
    const isAsking = !prelude && (phase === 'question' || phase === 'buzz') && t > 0;
    if (!live) screen.setClock(isAsking ? 1 - (Math.min(t, BUZZ) / BUZZ) * 0.62 : 1);

    const isUp = !prelude && !live && (mode === 'scores' || (hasPillars && past > RISE_AFTER));
    const since = mode === 'scores' ? modeTime - 0.6 : past - RISE_AFTER;
    raised = still || !isUp ? Number(isUp) : pop(clamp01(since / 0.9));

    const now2 = { t, phase, buzzed, correct };
    moveTeams(delta, now2);
    moveHost(delta, now2);
    moveBubble(delta, eye);
  }

  function redraw() {
    drawnBoard = '';
    for (const seat of seats) seat.drawn = '';
    pictures.dashboard(laptop.picture, { round: ROUNDS[0], names });
    bubble.say(`${ROUNDS[story.round % ROUNDS.length].answer}!`, font);
  }

  function lettersAt(time) {
    const { question, answer } = typedAt(time, ROUNDS[0]);
    return question.length + answer.length;
  }

  function restart(time = 0) {
    part = null;
    raised = 0;
    Object.assign(story, { time, round: 0, winner: FIRST_WINNER, phase: 'question' });
    seats.forEach((seat, i) => Object.assign(seat, { score: START_SCORES[i], drawn: '', on: 0 }));
    asked = null;
    drawnBoard = '';
  }

  return {
    events,
    seats,
    screen,
    laptop,
    update,
    redraw,
    /** What comes before the first round, or null once the quiz is on. */
    setPrelude(next) {
      const before = prelude;
      prelude = next;
      if (!before || !next || still) return;
      // Only what has just happened: not all of it at once after a jump down the page.
      const isNow = (at) => before.time < at && next.time >= at && next.time - before.time < 1.5;
      seats.forEach((seat, i) => isNow(joinedAt(i)) && events.onJoin?.(seat, i));
      if (lettersAt(next.time) > lettersAt(before.time)) events.onType?.();
      if (isNow(PRELUDE.design)) events.onDesign?.();
      if (isNow(deskAt(3))) events.onDesks?.();
    },
    /**
     * Plays the round that a visitor takes part in (site/PlayRound.jsx), or null to end it:
     * { step, number, round: { lines, answer }, press: { team, seconds, isRight },
     * scores: { you, teams }, seconds }. Team -1 is the visitor.
     */
    setLive(next) {
      if (!live || !next || live.step !== next.step || live.number !== next.number) {
        liveAt = clock;
        drawnBoard = '';
      }
      if (Boolean(live) !== Boolean(next)) restart();
      live = next;
    },
    /** Everybody on stage cheers now. */
    cheer() {
      cheerAt = clock;
    },
    /** Lets the desks rise by their scores after the answer. */
    setPillars(next) {
      hasPillars = next;
    },
    /** Back to before the round, so nothing of it is left on the empty stage. */
    rewind() {
      if (part) restart();
    },
    /** Goes to one part of the opening round, playing it when it comes from an earlier one. */
    setPart(next) {
      if (next === part) return;
      const isForward = PART_NAMES.indexOf(next) > PART_NAMES.indexOf(part);
      const { from, until, phase, endsAs = phase } = PARTS[next];
      restart(isForward ? from : until);
      part = next;
      story.phase = isForward ? phase : endsAs;
      if (story.phase === 'correct') givePoints();
    },
    /** 0 to 1 while a player has the floor, so the studio can dim around them. */
    focus: () =>
      mode === 'round' && !prelude && !live
        ? clamp01((story.time - BUZZ) * 5) * clamp01((CORRECT - story.time) * 6)
        : 0,
    /** True while the winning team is being celebrated. */
    celebrating: () => mode === 'round' && !prelude && !live && story.phase === 'correct',
    /** The team that buzzed, or will. */
    winner: winnerOf,
    setMode(next) {
      if (next === mode) return;
      mode = next;
      modeTime = 0;
      part = null;
      // Leaving mid-round finishes it, so every close-up matches the ending.
      if (story.phase !== 'correct') {
        story.time = HOLD;
        story.phase = 'correct';
        givePoints();
      }
    },
    setSlide(index) {
      slide = index;
    },
    /** The lettering on the board, the tables and in the bubbles. */
    setFont(next) {
      font = next || FONT;
      pictures.setFont(font);
      players.setFont(font);
      redraw();
    },
    recolor({ shirts } = {}) {
      figures.recolor(shirts === 'team');
      seats.forEach((seat, i) => {
        seat.own = shirts === 'team' ? players.colorOf(i) : null;
      });
      phones.recolor();
      redraw();
    },
    playerAt(raycaster) {
      const [hit] = raycaster.intersectObjects(
        seats.filter(({ group }) => group.visible).map((seat) => seat.hit),
      );
      return hit ? hit.object.userData.seat : -1;
    },
    /** Makes a player buzz now. Returns their name, or null while a round is being settled. */
    buzz(index) {
      const isBusy =
        prelude ||
        live ||
        story.phase === 'buzz' ||
        (story.phase === 'correct' && story.time < CORRECT + 1.4);
      if (isBusy) return null;
      const winner = index ?? (story.winner + 1 + Math.floor(Math.random() * 5)) % seats.length;
      if (story.phase === 'correct') nextRound(winner);
      story.winner = winner;
      story.time = BUZZ - 0.4;
      asked = winner;
      bubble.say(`${ROUNDS[story.round % ROUNDS.length].answer}!`, font);
      return seats[winner].name;
    },
    restart,
    /** Jumps to how the current close-up ends, for people who prefer no animation. */
    settle(eye) {
      modeTime = 99;
      for (let i = 0; i < 30; i += 1) update(0.05, 1, eye);
    },
    /** The finished moment, for people who prefer no animation. */
    freeze() {
      story.time = CORRECT;
    },
  };
}
