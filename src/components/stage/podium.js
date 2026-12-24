import * as THREE from 'three';
import { POSES, clapping } from './figures.js';
import { boltShape, line, surface } from './shapes.js';
import { fitText, FONT } from './type.js';

/** The winners' podium: three round steps, the teams that rise onto them and the cup. */

// First place in the middle, second on the left, third on the right.
const STEPS = [
  { x: 0, height: 2 },
  { x: -2.9, height: 1.42 },
  { x: 2.9, height: 0.96 },
];
const RADIUS = 1.3;
const TURN = 0.62;
const SIZE = 0.86;
const DOWN = 2.5;

export function createPodium(arena, { makePlayers, figures }, floorAt) {
  const { scene, mesh, mats, palette, css, track, canvasTexture, standard } = arena;
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const mix = (a, b, t) => `#${palette[a].clone().lerp(palette[b], t).getHexString()}`;

  const steps = STEPS.map(({ x, height }, i) => {
    const step = new THREE.Group();
    step.position.set(x, floorAt, i ? 0.15 : -0.15);
    group.add(step);
    const block = new THREE.CylinderGeometry(RADIUS, RADIUS + 0.03, height, 80);
    mesh(block, mats.body, step, [0, height / 2, 0]);
    const rim = mesh(new THREE.TorusGeometry(RADIUS, 0.032, 10, 96), mats.trim, step, [
      0,
      height,
      0,
    ]);
    rim.rotation.x = Math.PI / 2;
    const foot = mesh(
      new THREE.TorusGeometry(RADIUS + 0.05, 0.02, 8, 96),
      mats.strip,
      step,
      [0, 0.03, 0],
      false,
    );
    foot.rotation.x = Math.PI / 2;
    const [low, high] = [0.12, height - 0.13];
    const wide = 2 * TURN * RADIUS;
    const picture = canvasTexture(768, Math.round((768 * (high - low)) / wide));
    const screen = track(new THREE.MeshBasicMaterial({ map: picture.texture }));
    const front = surface(
      28,
      1,
      (u, v) => {
        const angle = (u * 2 - 1) * TURN;
        const y = low + v * (high - low);
        // The step is a little wider at its foot.
        const r = RADIUS + 0.02 + 0.03 * (1 - y / height);
        return [Math.sin(angle) * r, y, Math.cos(angle) * r];
      },
      false,
    );
    mesh(front, screen, step, [0, 0, 0], false);
    const people = new THREE.Group();
    step.add(people);
    return { group: step, people, picture, screen, height, x, team: null, members: [] };
  });

  /* ---- The cup ---- */
  const cup = new THREE.Group();
  const gold = standard({ metalness: 1, roughness: 0.16, side: THREE.DoubleSide });
  gold.color.set('#FFC93C');
  const profile = [
    [0.0, 0.1],
    [0.13, 0.1],
    [0.15, 0.115],
    [0.13, 0.145],
    [0.055, 0.17],
    [0.045, 0.24],
    [0.07, 0.28],
    [0.16, 0.34],
    [0.225, 0.44],
    [0.25, 0.58],
    [0.262, 0.74],
    [0.275, 0.76],
    [0.262, 0.775],
    [0.245, 0.76],
    [0.23, 0.6],
    [0.19, 0.46],
    [0.0, 0.4],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(new THREE.LatheGeometry(profile, 56), gold, cup);
  mesh(new THREE.CylinderGeometry(0.16, 0.175, 0.1, 40), mats.dark, cup, [0, 0.05, 0]);
  for (const side of [-1, 1]) {
    const bow = [
      [0.24, 0.7],
      [0.35, 0.73],
      [0.4, 0.62],
      [0.34, 0.49],
      [0.2, 0.42],
    ].map(([x, y]) => [side * x, y, 0]);
    mesh(line(bow, 0.024, { steps: 28, sides: 10 }), gold, cup);
  }
  const badge = new THREE.ExtrudeGeometry(boltShape(0.24), {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  mesh(badge, mats.dark, cup, [0, 0.58, 0.236]);

  let revealed = 9;
  let clock = 0;
  const hand = new THREE.Vector3();

  function drawFront(step, place, lit) {
    const { ctx, width, height, texture } = step.picture;
    const first = place === 1;
    const glow = ctx.createLinearGradient(0, 0, 0, height);
    if (first && lit) {
      glow.addColorStop(0, mix('primary', 'text', 0.18));
      glow.addColorStop(1, mix('primary', 'void', 0.14));
    } else {
      glow.addColorStop(0, mix('raised', 'text', lit ? 0.08 : 0));
      glow.addColorStop(1, mix('raised', 'void', 0.62));
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const name = lit ? 150 : 0;
    const foot = height > 560 ? 70 : 0;
    const big = Math.min(400, (height - name - foot) * 0.86);
    ctx.font = `850 ${big}px ${FONT}`;
    ctx.fillStyle = first && lit ? css('void') : css('primary');
    ctx.fillText(String(place), width / 2, name + (height - name - foot) / 2 + 8);
    if (lit) {
      const { text } = fitText(ctx, step.team.name, { most: 104, least: 50, room: width - 80 });
      ctx.fillStyle = first ? css('void') : css('text');
      ctx.fillText(text, width / 2, name * 0.62);
    }
    // The two taller steps have room for the mark at their foot.
    if (height > 560) {
      ctx.font = `800 40px ${FONT}`;
      ctx.fillStyle = first && lit ? css('void') : css('text');
      ctx.globalAlpha = 0.6;
      ctx.fillText('QNAHUT', width / 2, height - 44);
      ctx.globalAlpha = 1;
    }
    texture.needsUpdate = true;
  }
  const paint = () =>
    steps.forEach((step, i) => step.team && drawFront(step, step.place, revealed <= i + 1));

  return {
    group,
    steps,
    paint,
    /** Seats the best three, `{ team, look, place }` from first to third, out of sight. */
    build(winners) {
      revealed = 9;
      steps.forEach((step, i) => {
        const winner = winners[i];
        step.group.visible = Boolean(winner);
        step.people.clear();
        Object.assign(step, { team: winner?.team, place: winner?.place, up: 0, speed: 0, at: -99 });
        if (!winner) return;
        step.members = makePlayers(winner.team, winner.look);
        step.members.forEach((person, m) => {
          const x = step.members.length === 1 ? 0 : [-0.42, 0.42][m];
          person.group.position.set(x, 0, 0);
          person.group.scale.setScalar(SIZE);
          step.people.add(person.group);
        });
      });
      steps[0].people.add(cup);
      figures.recolor();
      paint();
    },
    /** Brings the team in this place up onto its step. */
    reveal(place) {
      revealed = place;
      const step = steps[place - 1];
      if (step?.team) step.at = clock;
      paint();
      return step?.team ? step : null;
    },
    get revealed() {
      return revealed;
    },
    update(delta, { still }) {
      clock += delta;
      steps.forEach((step, i) => {
        if (!step.team) return;
        const goal = revealed <= i + 1 ? 1 : 0;
        // They shoot up out of the step, a little too far, and land on it.
        step.speed += ((goal - step.up) * 90 - step.speed * 12) * delta;
        step.up = still ? goal : step.up + step.speed * delta;
        step.people.visible = step.up > 0.05;
        step.people.position.y = step.height + (step.up - 1) * DOWN;
        step.screen.color.setScalar(goal ? 1.05 : 0.5);
        if (!step.people.visible) return;
        const since = clock - step.at;
        const calm = i > 0 && revealed < i + 1;
        const holder = i === 0 ? step.members.at(-1) : null;
        step.members.forEach((person, m) => {
          const hop = Math.abs(Math.sin(since * 6.2 + m * 0.9 + i)) * Math.min(1, since * 2);
          const bounce = calm ? 0 : hop * (person === holder ? 0.1 : 0.24);
          person.target = calm ? clapping(clock, m * 2 + i) : POSES.cheer;
          person.lookTarget = calm ? -Math.sign(step.x) * 0.5 : 0;
          let reach = null;
          if (person === holder) {
            // One of the winners holds the cup up between them.
            const x = person.group.position.x - 0.36;
            cup.position.set(x, 2.1 + bounce * SIZE, 0.12);
            cup.rotation.y = Math.sin(clock * 1.4) * 0.5;
            step.people.updateWorldMatrix(true, false);
            reach = step.people.localToWorld(hand.copy(cup.position).setY(cup.position.y + 0.02));
          }
          figures.movePerson(person, delta, clock, {
            speed: calm ? 20 : 11,
            happy: calm ? 0.6 : 1,
            bounce,
            reach,
          });
        });
      });
    },
  };
}
