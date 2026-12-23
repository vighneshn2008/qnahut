import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createPeople, PLAYERS, POSES } from '../stage/people.js';

/**
 * The live round on the set: a quiz master on a podium in front of the big
 * screen, with three team tables on each side. A team buzzes, answers and wins
 * the confetti, and the scene holds there. `setMode` rearranges it for each
 * close-up on the page.
 */

const STAGE = 0.36;
const BUZZ = 3.2;
const ANSWER = 4.0;
const CORRECT = 5.6;
// The round stops here, on the winner's celebration.
const HOLD = 8.2;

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
const START_SCORES = [40, 20, 55, 10, 30, 50];

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (x) => x * x * (3 - 2 * x);
const pop = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);

export function createQuizShow({ track, mats, palette, canvasTexture, font, css }) {
  const group = new THREE.Group();
  const { add, geometry, themed, makePerson, movePerson } = createPeople({
    track,
    mats,
  });
  /* ---- Speech bubbles ---- */
  function makeBubble(width) {
    const surface = canvasTexture(512, 256);
    const material = track(
      new THREE.MeshBasicMaterial({ map: surface.texture, transparent: true, depthWrite: false }),
    );
    const bubble = new THREE.Mesh(track(new THREE.PlaneGeometry(width, width / 2)), material);
    bubble.geometry.translate(0, width / 4, 0);
    bubble.renderOrder = 5;
    bubble.scale.setScalar(0.001);
    group.add(bubble);
    let shown = '';
    return {
      mesh: bubble,
      draw(text, fill, color) {
        const key = `${text}${fill}${color}`;
        if (shown === key) return;
        shown = key;
        const { ctx, texture } = surface;
        ctx.clearRect(0, 0, 512, 256);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.roundRect(16, 14, 480, 176, 62);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(214, 184);
        ctx.lineTo(256, 246);
        ctx.lineTo(298, 184);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        let size = 88;
        do {
          size -= 4;
          ctx.font = `800 ${size}px ${font}`;
        } while (ctx.measureText(text).width > 410 && size > 30);
        ctx.fillText(text, 256, 106);
        texture.needsUpdate = true;
      },
      forget() {
        shown = '';
      },
    };
  }

  /* ---- The board ---- */
  const BOARD = { x: 0, y: 5.35, z: -2.5, width: 6.6, height: 3.2 };
  const board = new THREE.Group();
  board.position.set(BOARD.x, BOARD.y, BOARD.z);
  group.add(board);
  add(
    board,
    track(new RoundedBoxGeometry(BOARD.width + 0.42, BOARD.height + 0.42, 0.24, 5, 0.12)),
    mats.trim,
    [0, 0, -0.16],
  );
  const boardSurface = canvasTexture(1280, 620);
  add(
    board,
    track(new THREE.PlaneGeometry(BOARD.width, BOARD.height)),
    track(new THREE.MeshBasicMaterial({ map: boardSurface.texture })),
    [0, 0, 0],
    false,
  );
  const barMaterial = track(new THREE.MeshBasicMaterial());
  const bar = add(
    board,
    track(new THREE.PlaneGeometry(1, 0.13).translate(0.5, 0, 0)),
    barMaterial,
    [-2.6, -1.2, 0.01],
    false,
  );
  for (const x of [-2.6, 2.6])
    add(
      group,
      geometry('leg-board', () => new THREE.CylinderGeometry(0.08, 0.08, 3.3, 16)),
      mats.trim,
      [BOARD.x + x, STAGE + 1.65, BOARD.z - 0.16],
    );

  /* ---- Team tables ---- */
  const deskShape = track(new RoundedBoxGeometry(1.7, 1.0, 0.66, 5, 0.08));
  const deskTop = track(new RoundedBoxGeometry(1.8, 0.07, 0.78, 3, 0.035));
  const panelShape = track(new THREE.PlaneGeometry(1.5, 0.75));
  const chairShape = track(new RoundedBoxGeometry(0.7, 1.05, 0.12, 5, 0.06));
  const buttonShape = track(new THREE.SphereGeometry(0.15, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2));
  const buttonRing = track(new THREE.CylinderGeometry(0.19, 0.2, 0.05, 28));
  const hitShape = track(new THREE.BoxGeometry(1.75, 2.6, 1.2));
  const hitMaterial = track(new THREE.MeshBasicMaterial({ visible: false }));

  const seats = PLAYERS.slice(0, 6).map((team, i) => {
    const side = i < 3 ? -1 : 1;
    const [x, z, turn] = TABLES[i < 3 ? 2 - i : i - 3];
    const seat = new THREE.Group();
    seat.position.set(side * x, STAGE, z);
    seat.rotation.y = -side * turn;
    group.add(seat);
    add(seat, deskShape, mats.body, [0, 0.5, 0]);
    add(seat, deskTop, mats.trim, [0, 1.02, 0]);
    const surface = canvasTexture(512, 256);
    const panelMaterial = track(new THREE.MeshBasicMaterial({ map: surface.texture }));
    add(seat, panelShape, panelMaterial, [0, 0.5, 0.334], false);
    add(seat, buttonRing, mats.dark, [-0.58, 1.08, 0.08]);
    const buttonMaterial = track(
      new THREE.MeshStandardMaterial({ roughness: 0.25, emissiveIntensity: 0.3 }),
    );
    const button = add(seat, buttonShape, buttonMaterial, [-0.58, 1.1, 0.08]);
    // The first member is the one with a hand on the buzzer.
    const members = [-0.42, 0.42].map((memberX, m) => {
      const person = makePerson({ ...team[m], shirt: 'text' });
      person.group.position.set(memberX, 0.92, -0.52);
      person.group.scale.setScalar(0.85);
      seat.add(person.group);
      add(seat, chairShape, mats.stage, [memberX, 1.25, -0.92]);
      return person;
    });
    const hit = add(seat, hitShape, hitMaterial, [0, 1.3, -0.15], false);
    hit.userData.seat = i;
    seat.updateMatrixWorld();
    return {
      name: `Team ${i + 1}`,
      group: seat,
      spot: seat.localToWorld(new THREE.Vector3(-0.42, 0, -0.2)),
      members,
      surface,
      button,
      buttonMaterial,
      hit,
      score: START_SCORES[i],
    };
  });

  /* ---- The quiz master's podium, centre stage ---- */
  const podium = new THREE.Group();
  podium.position.set(0, STAGE, PODIUM.z);
  group.add(podium);
  add(podium, track(new THREE.CylinderGeometry(1.24, 1.32, PODIUM.height, 72)), mats.stage, [
    0,
    PODIUM.height / 2,
    0,
  ]);
  for (const [y, material] of [
    [PODIUM.height, mats.trim],
    [0.05, mats.strip],
  ]) {
    const ring = add(
      podium,
      track(new THREE.TorusGeometry(y > 0.1 ? 1.24 : 1.34, 0.025, 10, 96)),
      material,
      [0, y, 0],
      false,
    );
    ring.rotation.x = Math.PI / 2;
  }

  const host = makePerson({
    skin: '#D9A27C',
    hair: '#4A2C1E',
    style: 'quiff',
    shirt: 'primary',
    glasses: true,
    host: true,
  });
  host.group.position.set(-0.42, PODIUM.height, 0);
  podium.add(host.group);

  const winnerLight = new THREE.PointLight(0xffffff, 0, 7, 1.7);
  group.add(winnerLight);
  const answerBubble = makeBubble(1.75);

  /* ---- The quiz master's desk, with the host dashboard on it ---- */
  const lectern = new THREE.Group();
  lectern.position.set(0.62, PODIUM.height, 0.3);
  lectern.rotation.y = -0.16;
  lectern.scale.setScalar(0.86);
  podium.add(lectern);
  add(lectern, track(new RoundedBoxGeometry(1.5, 0.1, 0.95, 4, 0.05)), mats.trim, [0, 1.18, 0]);
  add(lectern, track(new THREE.CylinderGeometry(0.2, 0.42, 1.15, 40)), mats.body, [0, 0.58, 0]);
  const laptop = track(new RoundedBoxGeometry(1.2, 0.76, 0.05, 3, 0.025));
  const lid = new THREE.Group();
  lid.position.set(0, 1.25, 0.14);
  lid.rotation.x = -0.3;
  lectern.add(lid);
  add(lid, laptop, mats.dark, [0, 0.38, 0]);
  const deskSurface = canvasTexture(768, 480);
  add(
    lid,
    track(new THREE.PlaneGeometry(1.12, 0.68)),
    track(new THREE.MeshBasicMaterial({ map: deskSurface.texture })),
    [0, 0.38, 0.029],
    false,
  );

  /* ---- Drawing ---- */
  let drawnBoard = '';

  function drawBoard(state) {
    if (state === 'scores') {
      drawScores();
      return;
    }
    const round = ROUNDS[story.round % ROUNDS.length];
    const winner = seats[story.winner];
    const key = `${state}${story.round}${story.winner}${state === 'slide' ? slide : ''}`;
    if (drawnBoard === key) return;
    drawnBoard = key;
    if (state === 'slide') {
      drawSlide();
      return;
    }
    const { ctx, width, height, texture } = boardSurface;
    const right = state === 'correct';
    const glow = ctx.createRadialGradient(width / 2, 250, 40, width / 2, 250, 720);
    glow.addColorStop(0, css('raised'));
    glow.addColorStop(1, css('void'));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (right) {
      ctx.fillStyle = css('success');
      ctx.beginPath();
      ctx.arc(width / 2, 158, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = css('void');
      ctx.lineWidth = 26;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(width / 2 - 42, 160);
      ctx.lineTo(width / 2 - 10, 194);
      ctx.lineTo(width / 2 + 46, 124);
      ctx.stroke();
      ctx.fillStyle = css('text');
      ctx.font = `800 142px ${font}`;
      ctx.fillText(round.answer, width / 2, 366);
      ctx.fillStyle = css('success');
      ctx.font = `700 50px ${font}`;
      ctx.fillText(`Correct! 10 points to ${winner.name}`, width / 2, 508);
    } else {
      ctx.fillStyle = css(state === 'buzz' ? 'secondary' : 'primary');
      ctx.beginPath();
      ctx.roundRect(width / 2 - 210, 62, 420, 82, 41);
      ctx.fill();
      ctx.fillStyle = state === 'buzz' ? '#ffffff' : css('void');
      ctx.font = `700 40px ${font}`;
      ctx.fillText(
        state === 'buzz' ? `${winner.name} buzzed` : `Question ${(story.round % 9) + 1}`,
        width / 2,
        105,
      );
      ctx.fillStyle = css('text');
      ctx.font = `750 84px ${font}`;
      ctx.fillText(round.lines[0], width / 2, 266);
      ctx.fillText(round.lines[1], width / 2, 376);
    }
    texture.needsUpdate = true;
  }

  function fillRound(ctx, color, x, y, w, h, r) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  /** The Colosseum at dusk: three curved rows of arches and the broken outer wall. */
  function drawColosseum(ctx, width, height) {
    const sky = ctx.createLinearGradient(0, 0, 0, 500);
    sky.addColorStop(0, '#2B3F86');
    sky.addColorStop(0.6, '#E79A6B');
    sky.addColorStop(1, '#FFD9A0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const middle = width / 2;
    const radius = 440;
    // A point on the round wall: `turn` runs round it, `up` is the height.
    const at = (turn, up) => [
      middle + Math.sin(turn) * radius,
      438 + Math.cos(turn) * 48 - up * (0.9 + Math.cos(turn) * 0.1),
    ];
    const edge = Math.PI / 2;
    // The outer wall stands full height on the left and has fallen on the right.
    const topAt = (turn) => (turn < 0.12 ? 372 : turn < 0.3 ? 372 - (turn - 0.12) * 610 : 262);

    // The far side of the ring, seen over the low wall.
    ctx.fillStyle = '#8A5A3C';
    ctx.beginPath();
    ctx.ellipse(middle, 196, radius * 0.97, 58, 0, 0, Math.PI * 2);
    ctx.fill();

    const stone = ctx.createLinearGradient(middle - radius, 0, middle + radius, 0);
    stone.addColorStop(0, '#A8754C');
    stone.addColorStop(0.35, '#EFC48D');
    stone.addColorStop(0.7, '#CF9862');
    stone.addColorStop(1, '#80543A');
    ctx.fillStyle = stone;
    ctx.beginPath();
    for (let i = 0; i <= 60; i += 1) ctx.lineTo(...at(-edge + (Math.PI * i) / 60, 0));
    for (let i = 60; i >= 0; i -= 1) {
      const turn = -edge + (Math.PI * i) / 60;
      ctx.lineTo(...at(turn, topAt(turn)));
    }
    ctx.fill();

    // Arches narrow towards the sides, as they would on a round building.
    ctx.fillStyle = '#4A2A22';
    const count = 21;
    for (let i = 0; i < count; i += 1) {
      const turn = -edge + ((i + 0.5) / count) * Math.PI;
      const half = Math.max(1.5, Math.cos(turn) * 20);
      for (let row = 0; row < 3; row += 1) {
        const [x, foot] = at(turn, 14 + row * 84);
        ctx.beginPath();
        ctx.moveTo(x - half, foot);
        ctx.lineTo(x - half, foot - 36);
        ctx.ellipse(x, foot - 36, half, 20, 0, Math.PI, Math.PI * 2);
        ctx.lineTo(x + half, foot);
        ctx.fill();
      }
      // Small windows along what is left of the top storey.
      if (turn < 0.05) {
        const [x, foot] = at(turn, 300);
        ctx.fillRect(x - half * 0.4, foot - 24, half * 0.8, 24);
      }
    }
    // Ledges between the storeys.
    ctx.strokeStyle = '#FFE2B4';
    ctx.lineWidth = 6;
    for (const up of [84, 168, 256]) {
      ctx.beginPath();
      for (let i = 0; i <= 60; i += 1) ctx.lineTo(...at(-edge + (Math.PI * i) / 60, up));
      ctx.stroke();
    }
  }

  /** The kinds of item a quiz can hold, one per scroll step. */
  function drawSlide() {
    const { ctx, width, height, texture } = boardSurface;
    const middle = width / 2;
    ctx.fillStyle = css(slide === 3 ? 'secondary' : 'panel');
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (slide === 0) {
      fillRound(ctx, css('primary'), middle - 190, 74, 380, 78, 39);
      ctx.fillStyle = css('void');
      ctx.font = `700 38px ${font}`;
      ctx.fillText('Question 1', middle, 115);
      ctx.fillStyle = css('text');
      ctx.font = `750 86px ${font}`;
      ctx.fillText(ROUNDS[0].lines[0], middle, 300);
      ctx.fillText(ROUNDS[0].lines[1], middle, 412);
    } else if (slide === 1) {
      drawColosseum(ctx, width, height);
      fillRound(ctx, 'rgba(8,6,24,0.88)', 0, 504, width, 116, 0);
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 58px ${font}`;
      ctx.fillText('Which monument ?', middle, 564);
    } else if (slide === 2) {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, css('void'));
      sky.addColorStop(1, css('secondary'));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = css('primary');
      ctx.beginPath();
      ctx.arc(middle, 420, 190, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = css('void');
      ctx.beginPath();
      ctx.moveTo(0, 470);
      for (let x = 0; x <= width; x += 40)
        ctx.lineTo(x, 440 + Math.sin(x * 0.011) * 46 + Math.sin(x * 0.031) * 16);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(middle, 262, 104, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = css('void');
      ctx.beginPath();
      ctx.moveTo(middle - 32, 206);
      ctx.lineTo(middle + 62, 262);
      ctx.lineTo(middle - 32, 318);
      ctx.fill();
      fillRound(ctx, 'rgba(255,255,255,0.3)', 80, 552, width - 160, 20, 10);
      fillRound(ctx, css('primary'), 80, 552, (width - 160) * 0.42, 20, 10);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 56px ${font}`;
      ctx.fillText('Round 3', middle, 176);
      ctx.font = `850 172px ${font}`;
      ctx.fillText('Quick fire', middle, 326);
      ctx.font = `600 46px ${font}`;
      ctx.fillText('9 seconds each', middle, 474);
    }
    texture.needsUpdate = true;
  }

  function drawDesk() {
    const { ctx, width, height, texture } = deskSurface;
    ctx.fillStyle = css('void');
    ctx.fillRect(0, 0, width, height);
    fillRound(ctx, css('panel'), 24, 24, 470, 266, 20);
    fillRound(ctx, css('panel'), 24, 312, 470, 144, 20);
    fillRound(ctx, css('panel'), 516, 24, 228, 432, 20);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = css('text');
    ctx.font = `650 27px ${font}`;
    ctx.fillText(ROUNDS[0].lines[0], 50, 66);
    ctx.fillText(ROUNDS[0].lines[1], 50, 102);
    ctx.fillStyle = css('primary');
    ctx.font = `800 76px ${font}`;
    ctx.fillText('0:21', 48, 172);
    [
      ['Pause', 'primary', 'void', 50],
      ['Answer', 'raised', 'text', 192],
      ['Next', 'raised', 'text', 334],
    ].forEach(([label, fill, text, x]) => {
      fillRound(ctx, css(fill), x, 226, 128, 46, 13);
      ctx.fillStyle = css(text);
      ctx.textAlign = 'center';
      ctx.font = `650 21px ${font}`;
      ctx.fillText(label, x + 64, 250);
    });
    seats.slice(0, 2).forEach((seat, i) => {
      const y = 330 + i * 60;
      ctx.textAlign = 'left';
      ctx.fillStyle = css('text');
      ctx.font = `600 24px ${font}`;
      ctx.fillText(seat.name, 50, y + 25);
      fillRound(ctx, css('success'), 236, y, 108, 48, 13);
      fillRound(ctx, css('secondary'), 360, y, 108, 48, 13);
      ctx.textAlign = 'center';
      ctx.fillStyle = css('void');
      ctx.fillText('+10', 290, y + 25);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('-5', 414, y + 25);
    });
    seats.forEach((seat, i) => {
      const y = 44 + i * 66;
      fillRound(ctx, css('raised'), 534, y, 192, 52, 13);
      ctx.textAlign = 'left';
      ctx.fillStyle = css('text');
      ctx.font = `600 23px ${font}`;
      ctx.fillText(seat.name, 552, y + 27);
      ctx.fillStyle = css('success');
      ctx.beginPath();
      ctx.arc(700, y + 26, 8, 0, Math.PI * 2);
      ctx.fill();
    });
    texture.needsUpdate = true;
  }

  /** Standings before and after the last answer, with the winner climbing between them. */
  function drawScores() {
    const amount = Math.round(grown * 90) / 90;
    const key = `scores${amount}${story.round}${story.winner}`;
    if (drawnBoard === key) return;
    drawnBoard = key;
    const winner = seats[story.winner];
    const before = (seat) => seat.score - (seat === winner ? 10 : 0);
    const old = [...seats].sort((a, b) => before(b) - before(a));
    const now = [...seats].sort((a, b) => b.score - a.score);
    const top = now[0].score;
    const { ctx, width, height, texture } = boardSurface;
    ctx.fillStyle = css('panel');
    ctx.fillRect(0, 0, width, height);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = css('primary');
    ctx.font = `750 52px ${font}`;
    ctx.fillText('Leaderboard', 64, 60);
    // The climbing row is drawn last, so it passes over the others.
    [...now]
      .reverse()
      .sort((a, b) => (a === winner) - (b === winner))
      .forEach((seat) => {
        const place = old.indexOf(seat) + (now.indexOf(seat) - old.indexOf(seat)) * amount;
        const y = 112 + place * 82;
        const score = before(seat) + (seat.score - before(seat)) * amount;
        const mine = seat === winner;
        fillRound(ctx, css('void'), 56, y, width - 112, 70, 20);
        fillRound(
          ctx,
          css(mine ? 'secondary' : 'raised'),
          56,
          y,
          (width - 112) * (0.36 + 0.64 * (score / top)),
          70,
          20,
        );
        ctx.fillStyle = mine ? '#ffffff' : css('text');
        ctx.textAlign = 'left';
        ctx.font = `700 40px ${font}`;
        ctx.fillText(`${Math.round(place) + 1}`, 88, y + 37);
        ctx.fillText(seat.name, 152, y + 37);
        ctx.textAlign = 'right';
        ctx.font = `800 44px ${font}`;
        ctx.fillText(String(Math.round(score)), width - 88, y + 37);
      });
    texture.needsUpdate = true;
  }

  function drawSeat(seat, state) {
    const { ctx, width, height, texture } = seat.surface;
    const colors = {
      idle: ['raised', 'text'],
      buzz: ['secondary', null],
      win: ['success', 'void'],
    };
    const [fill, text] = colors[state];
    ctx.fillStyle = css(fill);
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = text ? css(text) : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 92px ${font}`;
    ctx.fillText(seat.name, width / 2, 98);
    ctx.fillStyle = state === 'idle' ? css('primary') : ctx.fillStyle;
    ctx.font = `700 56px ${font}`;
    ctx.fillText(`${seat.score} points`, width / 2, 192);
    texture.needsUpdate = true;
    seat.state = state;
  }

  /* ---- The round ---- */
  const story = { time: 0, round: 0, winner: FIRST_WINNER, phase: 'question' };
  let mode = 'round';
  let modeTime = 0;
  let slide = 0;
  let grown = 1;
  const events = { onBuzz: null, onCorrect: null };
  let asked = null;

  function nextRound(winner) {
    story.time = 0;
    story.round += 1;
    story.winner = winner;
    story.phase = 'question';
    asked = null;
  }

  function enter(phase) {
    story.phase = phase;
    const winner = seats[story.winner];
    if (phase === 'buzz') events.onBuzz?.(winner.group.position, asked);
    if (phase === 'correct') {
      winner.score += 10;
      events.onCorrect?.(winner.group.position, asked);
    }
  }

  let bubbles = 1;
  function fadeBubbles(delta) {
    bubbles += ((mode === 'round' ? 1 : 0) - bubbles) * (1 - Math.exp(-delta * 10));
    return bubbles;
  }

  function update(delta, clock) {
    if (mode === 'round') story.time = Math.min(HOLD, story.time + delta);
    modeTime += delta;
    if (story.phase === 'question' && story.time >= BUZZ) enter('buzz');
    if (story.phase === 'buzz' && story.time >= CORRECT) enter('correct');
    // Close-ups borrow a moment of the round; the round itself is untouched.
    const t = mode === 'buzzer' ? Math.min(BUZZ - 0.8 + modeTime, BUZZ + 0.7) : story.time;
    const phase =
      mode === 'buzzer'
        ? t < BUZZ
          ? 'question'
          : 'buzz'
        : mode === 'board'
          ? 'slide'
          : mode === 'scores'
            ? 'scores'
            : story.phase;
    const correct = phase === 'correct' || phase === 'scores';
    const buzzed = phase === 'buzz';
    // Waits for the camera to arrive before the scores move.
    grown = smooth(clamp01((modeTime - 0.8) / 1.3));
    drawBoard(phase);
    bar.visible = !correct && (phase !== 'slide' || slide === 0);
    bar.scale.x = 5.2 * (1 - (Math.min(t, BUZZ) / BUZZ) * 0.45);

    const winner = seats[story.winner];
    seats.forEach((seat, i) => {
      const mine = i === story.winner;
      const state = mine && correct ? 'win' : mine && buzzed ? 'buzz' : 'idle';
      if (seat.state !== state) drawSeat(seat, state);
      seat.members.forEach((person, m) => {
        const toWinner = (winner.group.position.x - seat.group.position.x) * 0.22;
        let bounce = 0;
        let happy = 0;
        let talk = 0;
        let speed = 8;
        if (mine && (m === 0 || correct)) {
          person.lookTarget = buzzed || correct ? 0 : Math.sin(clock * 0.8) * 0.2;
          if (t < BUZZ - 0.42) person.target = POSES.think;
          else if (t < BUZZ - 0.05) {
            person.target = POSES.windup;
            speed = 13;
          } else if (!correct) {
            person.target = t < ANSWER + 0.2 ? POSES.slam : POSES.rest;
            speed = 26;
            talk = t > ANSWER && t < ANSWER + 1.1 ? 1 : 0;
            bounce = t < BUZZ + 0.5 ? 0.1 * Math.exp(-(t - BUZZ) * 6) : 0;
          } else {
            // Two jumps, then a held pose.
            const out = clamp01((CORRECT + 1.9 - t) * 2);
            person.target = POSES.cheer;
            bounce = Math.abs(Math.sin((t - CORRECT) * 7 + m * 0.7)) * 0.24 * out;
            happy = 1;
          }
        } else {
          person.lookTarget =
            mine && buzzed
              ? -0.6
              : buzzed || correct
                ? toWinner
                : Math.sin(clock * 0.6 + i * 2 + m * 3) * 0.28;
          if (correct) {
            const beat = t < HOLD - 0.4 ? Math.sin(clock * 15 + i + m * 2) * 0.17 : 0;
            person.target = POSES.holdClap.map((value, k) => (k % 3 === 1 ? value + beat : value));
            speed = 24;
            happy = 0.45;
          } else {
            person.target = !buzzed && !correct && (i + m) % 3 === 0 ? POSES.think : POSES.rest;
          }
        }
        movePerson(person, delta, clock, { talk, bounce, happy, speed });
      });
      const pressed = mine && t > BUZZ - 0.05 && t < ANSWER;
      seat.button.scale.y = pressed ? 0.45 : 1;
      seat.buttonMaterial.emissiveIntensity = mine && (buzzed || correct) ? 2.2 : 0.3;
    });

    const cheering = correct && mode === 'round';
    host.target =
      mode === 'master'
        ? POSES.hostDesk
        : mode === 'board' || mode === 'scores'
          ? POSES.hostPoint
          : cheering
            ? POSES.hostCheer
            : t < 2.4
              ? POSES.hostPoint
              : buzzed
                ? POSES.hostListen
                : POSES.hostTalk;
    const towards = Math.sign(winner.group.position.x);
    host.lookTarget = buzzed
      ? towards * 0.6
      : cheering
        ? towards * 0.25
        : Math.sin(clock * 0.7) * 0.25;
    movePerson(host, delta, clock, {
      talk: mode === 'round' && ((t > 0 && t < 2.6) || (cheering && t < CORRECT + 1.3)) ? 1 : 0,
      happy: cheering ? 0.6 : 0,
      bounce: cheering ? Math.abs(Math.sin(t * 6)) * 0.07 * clamp01((CORRECT + 1.9 - t) * 2) : 0,
      speed: 7,
    });

    /* Bubbles */
    const round = ROUNDS[story.round % ROUNDS.length];
    const fade = clamp01(fadeBubbles(delta));
    answerBubble.draw(`${round.answer}!`, '#ffffff', '#15101C');
    const spoken = pop(clamp01((story.time - ANSWER) / 0.32)) * fade;
    answerBubble.mesh.scale.setScalar(Math.max(0.001, spoken));
    answerBubble.mesh.position.set(
      winner.spot.x,
      STAGE + 2.42 + Math.sin(clock * 3) * 0.03,
      winner.spot.z,
    );
    winnerLight.position.set(winner.group.position.x, STAGE + 3.1, winner.group.position.z + 1.6);
    winnerLight.color.copy(correct ? palette.success : palette.secondary);
    winnerLight.intensity += ((buzzed ? 26 : correct ? 9 : 0) - winnerLight.intensity) * delta * 9;
  }

  function redraw() {
    drawnBoard = '';
    drawDesk();
    answerBubble.forget();
    seats.forEach((seat) => drawSeat(seat, seat.state || 'idle'));
  }

  return {
    group,
    events,
    update,
    redraw,
    /** 0 to 1 while a player has the floor, so the studio can dim around them. */
    focus: () =>
      mode === 'round' ? clamp01((story.time - BUZZ) * 5) * clamp01((CORRECT - story.time) * 6) : 0,
    /** True while the winning team is being celebrated. */
    celebrating: () => mode === 'round' && story.phase === 'correct',
    /** Where the player with a hand on the buzzer sits. */
    winnerSpot: () => seats[story.winner].spot,
    setMode(next) {
      if (next === mode) return;
      mode = next;
      modeTime = 0;
      // Leaving mid-round finishes it, so every close-up matches the ending.
      if (story.phase !== 'correct') {
        story.time = HOLD;
        story.phase = 'correct';
        seats[story.winner].score += 10;
      }
    },
    setSlide(index) {
      slide = index;
    },
    recolor() {
      themed.forEach(({ material, key, shade }) =>
        material.color.copy(palette[key]).multiplyScalar(shade),
      );
      seats.forEach((seat) => {
        seat.buttonMaterial.color.copy(palette.secondary);
        seat.buttonMaterial.emissive.copy(palette.secondary);
      });
      barMaterial.color.copy(palette.primary);
      redraw();
    },
    playerAt(raycaster) {
      const [hit] = raycaster.intersectObjects(seats.map((seat) => seat.hit));
      return hit ? hit.object.userData.seat : -1;
    },
    /** Makes a player buzz now. Returns their name, or null while a round is being settled. */
    buzz(index) {
      const busy =
        story.phase === 'buzz' || (story.phase === 'correct' && story.time < CORRECT + 1.4);
      if (busy) return null;
      const winner = index ?? (story.winner + 1 + Math.floor(Math.random() * 5)) % seats.length;
      if (story.phase === 'correct') nextRound(winner);
      story.winner = winner;
      story.time = BUZZ - 0.4;
      asked = winner;
      return seats[winner].name;
    },
    /** Plays the opening round again, from the opening scores. */
    restart(time = 0) {
      story.time = time;
      story.round = 0;
      story.winner = FIRST_WINNER;
      story.phase = 'question';
      seats.forEach((seat, i) => {
        seat.score = START_SCORES[i];
        seat.state = '';
      });
      asked = null;
    },
    /** Jumps to how the current close-up ends, for people who prefer no animation. */
    settle() {
      modeTime = 99;
      for (let i = 0; i < 30; i += 1) update(0.05, 1);
    },
    /** The finished moment, for people who prefer no animation. */
    freeze() {
      story.time = CORRECT;
      for (let i = 0; i < 140; i += 1) update(0.02, 1);
    },
  };
}
