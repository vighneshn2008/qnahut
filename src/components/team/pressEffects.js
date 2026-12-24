/**
 * What a press on a team's phone sets off, drawn over the whole page: lightning into the
 * button, a ring of fire, shockwaves and a rain of sparks. It works on every phone, with
 * or without the 3D set, and only runs while there is something to draw.
 *
 * `isOn('fire')` and so on say what the theme lets go off (SHOW_EFFECTS), `energy()` how
 * much of it, where 1 is all, and `paper()` gives the colours of its confetti.
 */

import { emberOf, mix } from '../../utils/colour.js';
import { shakePage } from '../../utils/shake.js';

const TURN = Math.PI * 2;
const GRAVITY = 1500;
const BOLT_SECONDS = 0.46;
const random = (from, to) => from + Math.random() * (to - from);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** The page sinks, and comes back up. */
const SAG = [
  { transform: 'none', easing: 'ease-in' },
  { transform: 'translateY(22px) rotate(1.1deg)', offset: 0.24, easing: 'ease-out' },
  { transform: 'translateY(9px) rotate(-0.5deg)', offset: 0.5, easing: 'ease-in-out' },
  { transform: 'none' },
];

/** A soft round glow, to draw fire with. */
function glowOf(inner, outer) {
  const dot = document.createElement('canvas');
  dot.width = 64;
  dot.height = 64;
  const context = dot.getContext('2d');
  const fill = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  fill.addColorStop(0, inner);
  fill.addColorStop(0.4, outer);
  fill.addColorStop(1, 'transparent');
  context.fillStyle = fill;
  context.fillRect(0, 0, 64, 64);
  return dot;
}

/** A jagged line: the middle of every part is moved aside, again and again. */
function jagged(from, to, sway) {
  let line = [from, to];
  for (let size = sway; size > 3; size /= 1.9) {
    line = line.flatMap((point, i) => {
      if (!i) return [point];
      const [ax, ay] = line[i - 1];
      const [bx, by] = point;
      const long = Math.hypot(bx - ax, by - ay) || 1;
      const aside = random(-size, size) / long;
      return [[(ax + bx) / 2 + (ay - by) * aside, (ay + by) / 2 + (bx - ax) * aside], point];
    });
  }
  return line;
}

/** Returns null on a phone that has no room left to draw on. */
export function createPressEffects(canvas, { isOn = () => true, energy = () => 1, paper }) {
  const context = canvas.getContext('2d');
  if (!context) return null;
  // Fire in the theme's main colour: hot, burning, and dying down.
  let fire = [];
  let fireColor = '';
  const smoke = glowOf('#8b8b94', '#4a4a52');
  let width = 0;
  let height = 0;
  let ratio = 1;
  let frame = 0;
  let last = 0;
  let sparks = [];
  let flames = [];
  let puffs = [];
  let papers = [];
  let rings = [];
  let bolts = [];
  // Things that go on for a while: { until, act(delta) }.
  let going = [];
  let flash = null;
  let clock = 0;

  function readColors() {
    const style = getComputedStyle(canvas);
    const colorOf = (name) => style.getPropertyValue(`--color-${name}`).trim() || '#ffffff';
    const primary = colorOf('accent-primary');
    if (primary !== fireColor) {
      fireColor = primary;
      const ember = emberOf(primary);
      fire = [
        glowOf(mix(primary, '#ffffff', 0.8), primary),
        glowOf(mix(primary, '#ffffff', 0.35), mix(primary, ember, 0.55)),
        glowOf(mix(primary, ember, 0.6), mix(ember, '#000000', 0.25)),
      ];
    }
    return {
      primary,
      secondary: colorOf('accent-secondary'),
      success: colorOf('accent-success'),
      text: colorOf('text-primary'),
    };
  }

  function fit() {
    width = window.innerWidth;
    height = window.innerHeight;
    // Sharp enough, and never more than a phone can fill in time.
    ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2.2e6 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }

  /* ---- What there is ---- */

  /** So many of them as there should be with this much `energy`. */
  const many = (count) => Math.round(count * energy());
  const sizeOf = (size) => size * energy() ** 0.45;
  /** Light gets softer when there is less of it, and never brighter than usual. */
  const softly = (light) => light * Math.min(1, energy());

  function addSpark(x, y, angle, speed, colors, { life = random(0.55, 1.35), fall = 1 } = {}) {
    sparks.push({
      x,
      y,
      vx: Math.sin(angle) * sizeOf(speed),
      vy: -Math.cos(angle) * sizeOf(speed),
      age: 0,
      life,
      wide: random(1.6, 4.4),
      color: pick(colors),
      fall,
      jumps: 1,
    });
  }

  function addFlame(x, y, size) {
    flames.push({
      x,
      y,
      vx: random(-46, 46),
      vy: random(-430, -150),
      age: 0,
      life: random(0.35, 0.75),
      size: sizeOf(size),
    });
  }

  const addRing = (x, y, from, color, { wait = 0, wide = 24, life = 0.85 } = {}) =>
    rings.push({
      x,
      y,
      from,
      to: Math.hypot(width, height) * 0.92,
      color,
      age: -wait,
      life,
      wide,
    });

  /** Lightning, with branches, that comes down a second time on another way. */
  function addBolt(from, to, color) {
    const shape = () => {
      const main = jagged(from, to, Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.17);
      const branches = Array.from({ length: 7 }, () => {
        const start = main[Math.floor(random(0.12, 0.86) * main.length)];
        const angle = random(-1.25, 1.25);
        const long = random(70, 230);
        const end = [start[0] + Math.sin(angle) * long, start[1] + Math.cos(angle) * long];
        return { line: jagged(start, end, long * 0.2), wide: random(0.25, 0.5) };
      });
      return [{ line: main, wide: 1 }, ...branches];
    };
    bolts.push({ shape, lines: shape(), color, age: 0, again: 0.13, life: BOLT_SECONDS });
  }

  /** Adds `rate` things a second for some seconds, however fast the phone draws. */
  function pour(seconds, rate, add) {
    let due = 0;
    going.push({
      until: clock + seconds,
      act(delta) {
        for (due = Math.min(26, due + many(rate) * delta); due >= 1; due -= 1) add();
      },
    });
  }

  /** Little arcs that crackle around the edge of the button. */
  function crackle(x, y, radius, color, seconds) {
    let wait = 0;
    going.push({
      until: clock + seconds,
      act(delta) {
        wait -= delta;
        if (wait > 0) return;
        wait = 0.055;
        const lines = Array.from({ length: 4 }, () => {
          const angle = random(0, TURN);
          const next = angle + random(-0.7, 0.7);
          const far = radius * random(1.25, 1.8);
          const from = [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
          const to = [x + Math.cos(next) * far, y + Math.sin(next) * far];
          return { line: jagged(from, to, radius * 0.16), wide: 0.34 };
        });
        bolts.push({ lines, color, age: 0, again: 9, life: 0.09 });
      },
    });
  }

  /* ---- Moving and drawing it ---- */

  function step(delta) {
    clock += delta;
    going = going.filter((item) => {
      item.act(delta);
      return clock < item.until;
    });
    const slow = Math.exp(-1.5 * delta);
    sparks = sparks.filter((spark) => {
      spark.age += delta;
      spark.vx *= slow;
      spark.vy = spark.vy * slow + GRAVITY * spark.fall * delta;
      spark.x += spark.vx * delta;
      spark.y += spark.vy * delta;
      if (spark.y > height && spark.vy > 0 && spark.jumps > 0) {
        spark.jumps -= 1;
        spark.vy *= -0.42;
      }
      return spark.age < spark.life;
    });
    flames = flames.filter((flame) => {
      flame.age += delta;
      flame.x += flame.vx * delta;
      flame.y += flame.vy * delta;
      return flame.age < flame.life;
    });
    puffs = puffs.filter((puff) => {
      puff.age += delta;
      puff.x += (puff.vx + Math.sin(puff.age * 2.4 + puff.phase) * 16) * delta;
      puff.y += puff.vy * delta;
      return puff.age < puff.life;
    });
    const air = Math.exp(-1.7 * delta);
    papers = papers.filter((paper) => {
      paper.age += delta;
      paper.vx *= air;
      paper.vy = paper.vy * air + GRAVITY * 0.62 * delta;
      paper.x += (paper.vx + Math.sin(paper.age * 5 + paper.phase) * 60) * delta;
      paper.y += paper.vy * delta;
      return paper.y < height + 40 || paper.vy < 0;
    });
    rings = rings.filter((ring) => {
      ring.age += delta;
      return ring.age < ring.life;
    });
    bolts = bolts.filter((bolt) => {
      bolt.age += delta;
      if (bolt.age > bolt.again) {
        bolt.again = 9;
        bolt.lines = bolt.shape();
      }
      return bolt.age < bolt.life;
    });
    if (flash) flash.age += delta;
    if (flash?.age > flash?.life) flash = null;
  }

  function trace(line) {
    context.beginPath();
    line.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
  }

  function draw() {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.globalCompositeOperation = 'source-over';
    context.globalAlpha = 1;
    context.clearRect(0, 0, width, height);
    for (const { x, y, age, life, size } of puffs) {
      const t = age / life;
      const wide = size * (0.6 + t * 1.5);
      context.globalAlpha = Math.min(1, t * 6) * (1 - t) * 0.42;
      context.drawImage(smoke, x - wide, y - wide, wide * 2, wide * 2);
    }
    context.globalCompositeOperation = 'lighter';
    context.lineCap = 'round';
    context.lineJoin = 'round';

    if (flash) {
      const left = 1 - flash.age / flash.life;
      const fill = context.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, height);
      fill.addColorStop(0, '#fff');
      fill.addColorStop(0.28, flash.color);
      fill.addColorStop(1, 'transparent');
      context.globalAlpha = softly(flash.power * left * left);
      context.fillStyle = fill;
      context.fillRect(0, 0, width, height);
    }
    for (const { x, y, age, life, size } of flames) {
      const t = age / life;
      const wide = size * (1 - t * 0.72);
      context.globalAlpha = Math.min(1, t * 9) * (1 - t) * 0.72;
      context.drawImage(
        fire[Math.min(2, Math.floor(t * 3.4))],
        x - wide,
        y - wide * 1.25,
        wide * 2,
        wide * 2.5,
      );
    }
    for (const { x, y, from, to, color, age, life, wide } of rings) {
      if (age < 0) continue;
      const t = age / life;
      context.globalAlpha = softly((1 - t) ** 1.3);
      context.strokeStyle = color;
      context.lineWidth = Math.max(0.5, wide * (1 - t));
      context.beginPath();
      context.arc(x, y, from + (to - from) * (1 - (1 - t) ** 2.4), 0, TURN);
      context.stroke();
    }
    for (const { lines, color, age, life } of bolts) {
      // Bright, a short dip, bright again, and gone.
      const dip = age > 0.07 && age < 0.13 && life === BOLT_SECONDS ? 0.4 : 1;
      const left = Math.min(1, (1 - age / life) * 2.2) * dip;
      for (const { line, wide } of lines) {
        trace(line);
        for (const [thick, alpha, stroke] of [
          [34, 0.16, color],
          [15, 0.42, color],
          [5.2, 1, '#fff'],
        ]) {
          context.globalAlpha = softly(alpha * left);
          context.strokeStyle = stroke;
          context.lineWidth = thick * wide;
          context.stroke();
        }
      }
    }
    for (const { x, y, vx, vy, age, life, wide, color } of sparks) {
      const left = 1 - age / life;
      context.globalAlpha = Math.min(1, left * 2.4);
      context.strokeStyle = color;
      context.lineWidth = wide * (0.4 + 0.6 * left);
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - vx * 0.035, y - vy * 0.035);
      context.stroke();
    }
    context.globalCompositeOperation = 'source-over';
    context.globalAlpha = 1;
    for (const paper of papers) {
      const angle = paper.turn + paper.age * paper.spin;
      const flip = Math.cos(paper.age * paper.flutter + paper.phase);
      context.setTransform(
        ratio * Math.cos(angle),
        ratio * Math.sin(angle),
        -ratio * Math.sin(angle) * flip,
        ratio * Math.cos(angle) * flip,
        ratio * paper.x,
        ratio * paper.y,
      );
      context.fillStyle = paper.color;
      context.fillRect(-paper.wide / 2, -paper.tall / 2, paper.wide, paper.tall);
    }
  }

  function loop(now) {
    const delta = Math.min(0.04, Math.max(0, now - last) / 1000);
    last = now;
    step(delta);
    draw();
    const isBusy =
      flash || [going, sparks, flames, puffs, papers, rings, bolts].some((list) => list.length > 0);
    frame = isBusy ? requestAnimationFrame(loop) : 0;
  }

  function start() {
    if (frame) return;
    fit();
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }

  function placeOf(button) {
    const { left, top, width: wide, height: tall } = button.getBoundingClientRect();
    return { x: left + wide / 2, y: top + tall / 2, radius: wide / 2 };
  }
  const pageOf = (button) => button.closest('main, [role="dialog"]');

  /* ---- The effects, by the names of their switches ---- */

  const parts = {
    flashes({ x, y }, { secondary }) {
      flash = { x, y, color: secondary, age: 0, life: 0.5, power: 0.95 };
    },
    lightning({ x, y, radius }, { primary }) {
      addBolt([x + random(-90, 90), -30], [x, y - radius * 0.7], primary);
      crackle(x, y, radius * 0.98, primary, 0.75);
    },
    ripples({ x, y, radius }, { primary, secondary }) {
      addRing(x, y, radius, '#fff', { wide: 30, life: 0.7 });
      addRing(x, y, radius, secondary, { wait: 0.07, wide: 44 });
      addRing(x, y, radius, primary, { wait: 0.2, wide: 22, life: 1 });
    },
    sparks({ x, y, radius }, { primary, text }) {
      for (let i = 0; i < many(110); i += 1) {
        const angle = random(0, TURN);
        const [side, up] = [Math.sin(angle) * radius * 0.9, Math.cos(angle) * radius * 0.9];
        const colors = [primary, primary, text];
        addSpark(x + side, y - up, angle, random(260, 1500), colors);
      }
    },
    /** The edge of the button burns for a moment. */
    fire({ x, y, radius }) {
      pour(0.85, 330, () => {
        const angle = random(0, TURN);
        const edge = radius * random(0.94, 1.08);
        const size = radius * random(0.15, 0.4);
        addFlame(x + Math.cos(angle) * edge, y + Math.sin(angle) * edge, size);
      });
    },
    smoke({ x, y, radius }) {
      pour(1.1, 34, () => {
        const side = random(-0.75, 0.75);
        puffs.push({
          x: x + side * radius,
          y: y + random(-0.6, 0.2) * radius,
          vx: side * 34,
          vy: random(-150, -70),
          age: 0,
          life: random(1.1, 2),
          size: radius * random(0.22, 0.42),
          phase: random(0, TURN),
        });
      });
    },
    fireworks({ x, y, radius }, { primary, text }) {
      [
        [-1.1, 2.4],
        [1.2, 3],
        [0, 3.9],
      ].forEach(([side, up], i) => {
        const until = clock + i * 0.3;
        const open = () => {
          for (let k = 0; k < many(64); k += 1)
            addSpark(
              x + side * radius,
              Math.max(70, y - up * radius),
              random(0, TURN),
              random(150, 470),
              [primary, primary, text],
              { life: random(0.8, 1.4), fall: 0.16 },
            );
        };
        going.push({ until, act: () => clock >= until && open() });
      });
    },
    confetti() {
      const colors = paper();
      for (let i = 0; i < many(130); i += 1) {
        const side = i % 2 ? 1 : -1;
        const angle = -side * random(0.05, 0.75);
        const speed = random(700, 1900);
        papers.push({
          x: side > 0 ? width + 10 : -10,
          y: height * random(0.72, 1),
          vx: Math.sin(angle) * speed,
          vy: -Math.cos(angle) * speed,
          age: 0,
          turn: random(0, TURN),
          spin: random(-5, 5),
          flutter: random(6, 13),
          phase: random(0, TURN),
          wide: random(7, 13),
          tall: random(10, 19),
          color: pick(colors),
        });
      }
    },
    shake: (_, colors, button) => shakePage(pageOf(button), Math.min(4, 2.5 * energy())),
  };

  /** Sets off those of these parts that the theme has on. */
  function play(names, button = null) {
    start();
    const place = button && placeOf(button);
    const colors = readColors();
    for (const name of names) if (isOn(name)) parts[name]?.(place, colors, button);
  }

  return {
    /** The press itself: everything at once, before anybody knows who was first. */
    strike: (button) =>
      play(['flashes', 'lightning', 'ripples', 'sparks', 'fire', 'shake'], button),
    /** That press was the first one: a fountain out of the button, and a second blast. */
    triumph(button) {
      start();
      const { x, y, radius } = placeOf(button);
      const { success, text } = readColors();
      if (isOn('flashes')) flash = { x, y, color: success, age: 0, life: 0.8, power: 0.7 };
      if (isOn('ripples')) {
        addRing(x, y, radius, success, { wide: 54, life: 1 });
        addRing(x, y, radius, text, { wait: 0.16, wide: 20, life: 1 });
      }
      if (!isOn('sparks')) return;
      const colors = [success, success, text];
      pour(1.5, 260, () => {
        const side = random(-0.5, 0.5);
        const from = x + side * radius * 1.5;
        const angle = side + random(-0.12, 0.12);
        const life = random(0.9, 1.7);
        addSpark(from, y - radius * 0.7, angle, random(900, 1750), colors, { life });
      });
    },
    /** A wrong answer: a short circuit, and smoke out of the button. */
    fizzle(button) {
      play(['smoke'], button);
      const { x, y, radius } = placeOf(button);
      const { primary, secondary, text } = readColors();
      if (isOn('lightning')) crackle(x, y, radius * 0.9, secondary, 0.4);
      for (let i = 0; isOn('sparks') && i < many(46); i += 1) {
        const angle = random(-1.3, 1.3);
        const from = x + Math.sin(angle) * radius * 0.7;
        addSpark(from, y - radius * 0.5, angle, random(120, 620), [primary, text]);
      }
      if (isOn('shake')) pageOf(button)?.animate(SAG, { duration: 720 });
    },
    /** New points: confetti from both sides, all over the page. */
    shower: () => play(['confetti']),
    /** One effect by itself, for whoever chooses them. */
    show: (name, button) => play([name], button),
    dispose: () => cancelAnimationFrame(frame),
  };
}
