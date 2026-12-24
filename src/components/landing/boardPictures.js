import { boltShape, clamp01, smooth } from '../stage/shapes.js';
import { fitText, FONT } from '../stage/type.js';
import { PRELUDE } from './story.js';

/**
 * What the screens of the show say: the big one behind the quiz master and the
 * laptop on the desk. Everything is painted in the theme's own colours.
 */

const WIDE = 1280;
const TALL = 620;
const MIDDLE = WIDE / 2;

// A real code: it opens the website, where a phone finds its way to the buzzer.
const CODE_SIZE = 29;
const CODE = (
  '8taxrz 4inwht 6gxxzx 6glkrh 6glgm5 4imlvl 8tz2pr q8lc 8b3y6c v0v61 71rbtj 5bkp2q 57jh6z 1hgw9 4y3mcr ' +
  '7hxp1m 72lhaj 28d26l 594rjn 2k5md6 6gyigg vaxj 8txzkr 4jhoux 6h2eb7 6gdkxj 6hgiex 4jbt9u 8tv2ij'
)
  .split(' ')
  .map((row) => parseInt(row, 36).toString(2).padStart(CODE_SIZE, '0'));

export function createPictures({ palette, css }) {
  let font = FONT;
  const mix = (a, b, t) => `#${palette[a].clone().lerp(palette[b], t).getHexString()}`;

  /** Gets a picture ready to be drawn on, in units of 1280 by 620. */
  function open({ ctx, width, height }) {
    ctx.setTransform(width / WIDE, 0, 0, height / TALL, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    return ctx;
  }

  /** The lit background that every slide has. */
  function ground(ctx, from = mix('raised', 'text', 0.07), to = mix('raised', 'void', 0.74)) {
    const light = ctx.createRadialGradient(MIDDLE, 260, 30, MIDDLE, 290, 780);
    light.addColorStop(0, from);
    light.addColorStop(1, to);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, WIDE, TALL);
  }

  function box(ctx, color, x, y, w, h, r) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function disc(ctx, color, x, y, r) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function write(ctx, text, x, y, { size, weight = 750, color = css('text'), room = 1130, face }) {
    const { text: shown } = fitText(ctx, text, {
      weight,
      most: size,
      least: 20,
      room,
      font: face || font,
    });
    ctx.fillStyle = color;
    ctx.fillText(shown, x, y);
  }

  /** A label in a pill, in the middle of the board. */
  function chip(ctx, text, y, { color = css('primary'), ink = css('void'), size = 40 } = {}) {
    ctx.font = `750 ${size}px ${font}`;
    const wide = Math.min(1000, ctx.measureText(text).width + size * 1.9);
    box(ctx, color, MIDDLE - wide / 2, y - size, wide, size * 2, size);
    write(ctx, text, MIDDLE, y + 3, { size, color: ink, room: wide - size });
  }

  const bolt = boltShape(1).getPoints();
  function drawBolt(ctx, x, y, tall) {
    ctx.beginPath();
    bolt.forEach((point) => ctx.lineTo(x + point.x * tall, y - point.y * tall));
    ctx.closePath();
  }

  /* ---- Before the quiz ---- */

  /** The logo, with rays of light behind it. */
  function title(ctx) {
    ground(ctx, mix('raised', 'primary', 0.2));
    ctx.save();
    ctx.translate(MIDDLE, TALL / 2);
    const rays = ctx.createRadialGradient(0, 0, 60, 0, 0, 640);
    rays.addColorStop(0, `${css('primary')}66`);
    rays.addColorStop(1, `${css('primary')}00`);
    ctx.fillStyle = rays;
    for (let i = 0; i < 12; i += 1) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(1000, -100);
      ctx.lineTo(1000, 100);
      ctx.fill();
    }
    ctx.restore();
    ctx.lineJoin = 'round';
    drawBolt(ctx, MIDDLE, TALL / 2, 430);
    ctx.lineWidth = 46;
    ctx.strokeStyle = css('void');
    ctx.stroke();
    ctx.fillStyle = css('primary');
    ctx.fill();
  }

  /** The quiz as its host types it: a plain white page, with nothing to design. */
  function draft(ctx, time, round) {
    const typed = (text, from, perSecond) =>
      text.slice(0, Math.max(0, Math.floor((time - from) * perSecond)));
    const question = typed(round.lines.join(' '), PRELUDE.type, 17);
    const answer = typed(round.answer, PRELUDE.answer, 7);
    const isAnswering = time >= PRELUDE.answer;
    ctx.fillStyle = '#eceef4';
    ctx.fillRect(0, 0, WIDE, TALL);
    ctx.textAlign = 'left';
    const field = (label, text, y, h, isOn) => {
      ctx.fillStyle = '#4d5470';
      ctx.font = "650 38px 'Onest Variable', sans-serif";
      ctx.fillText(label, 90, y - 38);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = isOn ? '#2f62ff' : '#c3c8d8';
      ctx.lineWidth = isOn ? 8 : 4;
      ctx.beginPath();
      ctx.roundRect(86, y, WIDE - 172, h, 20);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#12162a';
      ctx.font = "550 60px 'Onest Variable', sans-serif";
      ctx.fillText(text, 124, y + h / 2 + 3);
      if (isOn && Math.floor(time * 2.6) % 2 === 0) {
        ctx.fillStyle = '#2f62ff';
        ctx.fillRect(132 + ctx.measureText(text).width, y + h / 2 - 34, 5, 68);
      }
    };
    field('Question', question, 128, 152, !isAnswering);
    field('Answer', answer, 392, 132, isAnswering);
    ctx.textAlign = 'center';
  }

  /** The typed page turns into a finished slide, from left to right. */
  function designed(ctx, swept, round) {
    if (swept <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WIDE * swept, TALL);
    ctx.clip();
    question(ctx, round, 1);
    ctx.restore();
    if (swept >= 1) return;
    const edge = WIDE * swept;
    const light = ctx.createLinearGradient(edge - 210, 0, edge, 0);
    light.addColorStop(0, `${css('primary')}00`);
    light.addColorStop(1, css('primary'));
    ctx.fillStyle = light;
    ctx.fillRect(edge - 210, 0, 210, TALL);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(edge - 5, 0, 10, TALL);
  }

  /** Nine looks to pick from. The chosen one is bigger and wears a frame. */
  function themes(ctx, list, chosen) {
    ground(ctx);
    const [w, h, gap] = [372, 164, 24];
    const card = ({ name, colors }, i) => {
      const isOn = i === chosen;
      const x = 58 + (i % 3) * (w + gap);
      const y = 40 + Math.floor(i / 3) * (h + gap);
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(isOn ? 1.09 : 1, isOn ? 1.09 : 1);
      if (isOn) box(ctx, css('text'), -w / 2 - 9, -h / 2 - 9, w + 18, h + 18, 34);
      const light = ctx.createRadialGradient(0, -20, 10, 0, 0, 230);
      light.addColorStop(0, colors.bgRaised);
      light.addColorStop(1, colors.bgVoid);
      box(ctx, light, -w / 2, -h / 2, w, h, 26);
      disc(ctx, colors.accentPrimary, -30, -24, 30);
      disc(ctx, colors.accentSecondary, 30, -24, 30);
      write(ctx, name, 0, 44, { size: 31, color: colors.textPrimary, room: w - 34 });
      ctx.restore();
    };
    list.forEach((theme, i) => i !== chosen && card(theme, i));
    if (list[chosen]) card(list[chosen], chosen);
  }

  /** The code to scan, and the teams that have done so. */
  function joining(ctx, names, count) {
    ground(ctx);
    const size = 400;
    box(ctx, '#ffffff', 78, (TALL - size) / 2, size, size, 34);
    const cell = (size - 56) / CODE_SIZE;
    ctx.fillStyle = '#0a0c18';
    CODE.forEach((row, y) =>
      [...row].forEach((bit, x) => {
        // A little overlap, so that no light line shows between the squares.
        if (bit === '1')
          ctx.fillRect(106 + x * cell, (TALL - size) / 2 + 28 + y * cell, cell + 0.6, cell + 0.6);
      }),
    );
    const isFull = count === names.length;
    write(ctx, isFull ? 'Everyone is in' : 'Scan to join', 856, 118, { size: 64, room: 660 });
    names.forEach((name, i) => {
      const x = 540 + (i % 2) * 324;
      const y = 196 + Math.floor(i / 2) * 118;
      const isIn = i < count;
      box(ctx, isIn ? css('success') : mix('raised', 'void', 0.45), x, y, 304, 98, 26);
      if (isIn) write(ctx, name, x + 152, y + 52, { size: 42, color: css('void'), room: 270 });
    });
  }

  /* ---- The round ---- */

  function question(ctx, round, number) {
    ground(ctx);
    chip(ctx, `Question ${number}`, 104);
    const long = round.lines.reduce((a, b) => (b.length > a.length ? b : a));
    const { size } = fitText(ctx, long, { weight: 800, most: 104, least: 40, room: 1120, font });
    round.lines.forEach((line, i) =>
      write(ctx, line, MIDDLE, 290 + i * size * 1.24, { size, weight: 800 }),
    );
  }

  /** Who was first, over the question, and after how many `seconds` if that is known. */
  function buzzed(ctx, round, name, number = 1, seconds = 0) {
    question(ctx, round, number);
    const after = seconds ? ` after ${seconds.toFixed(2)} s` : '';
    chip(ctx, `${name} buzzed${after}`, 104, { color: css('secondary'), ink: '#ffffff' });
  }

  /** Before the round that a visitor plays along with. */
  function invite(ctx) {
    ground(ctx, mix('raised', 'primary', 0.2));
    write(ctx, 'Go on, press it', MIDDLE, 236, { size: 128, weight: 850 });
    write(ctx, 'Three questions. Buzz first,', MIDDLE, 402, { size: 54, color: css('primary') });
    write(ctx, 'then say your answer out loud.', MIDDLE, 474, { size: 54, color: css('primary') });
  }

  function number(ctx, count) {
    ground(ctx, mix('raised', 'primary', 0.2));
    write(ctx, 'Question', MIDDLE, 150, { size: 84, weight: 800 });
    write(ctx, String(count), MIDDLE, 392, { size: 330, weight: 850, color: css('primary') });
  }

  /** An answer that nobody has points for, or not yet. */
  function answer(ctx, round, note) {
    ground(ctx);
    write(ctx, round.answer, MIDDLE, 262, { size: 168, weight: 850, color: css('primary') });
    write(ctx, note, MIDDLE, 446, { size: 60 });
  }

  function correct(ctx, round, note) {
    ground(ctx, mix('success', 'raised', 0.55), mix('raised', 'void', 0.7));
    disc(ctx, css('success'), MIDDLE, 142, 84);
    ctx.strokeStyle = css('void');
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(MIDDLE - 38, 144);
    ctx.lineTo(MIDDLE - 9, 175);
    ctx.lineTo(MIDDLE + 42, 112);
    ctx.stroke();
    write(ctx, round.answer, MIDDLE, 346, { size: 176, weight: 850 });
    write(ctx, note, MIDDLE, 508, { size: 52, color: css('success') });
  }

  function winner(ctx, name, points) {
    ground(ctx, mix('raised', 'primary', 0.24));
    chip(ctx, 'Winner', 116, { size: 46 });
    write(ctx, name, MIDDLE, 312, { size: 176, weight: 850 });
    write(ctx, points, MIDDLE, 494, { size: 76, color: css('primary') });
  }

  /** The standings. `rows` are `{ name, score, part, y, isMine }`, `y` counted in rows. */
  function scores(ctx, rows) {
    ground(ctx);
    const [left, wide, step, tall] = [56, WIDE - 112, 95, 80];
    // The climbing row is drawn last, so it passes over the others.
    [...rows]
      .sort((a, b) => a.isMine - b.isMine)
      .forEach(({ name, place, score, part, y, isMine }) => {
        const top = 32 + y * step;
        box(ctx, mix('raised', 'void', 0.62), left, top, wide, tall, 24);
        const bar = ctx.createLinearGradient(left, 0, left + wide * part, 0);
        bar.addColorStop(0, isMine ? mix('primary', 'void', 0.12) : mix('raised', 'text', 0.03));
        bar.addColorStop(1, isMine ? css('primary') : mix('raised', 'text', 0.16));
        box(ctx, bar, left, top, wide * part, tall, 24);
        const ink = isMine ? css('void') : css('text');
        ctx.textAlign = 'left';
        write(ctx, String(place), left + 34, top + 43, { size: 44, color: ink });
        write(ctx, name, left + 104, top + 43, { size: 44, color: ink });
        ctx.textAlign = 'right';
        const isOver = part > 0.96;
        write(ctx, score, left + wide - 34, top + 43, {
          size: 50,
          weight: 850,
          color: isOver ? ink : css('text'),
        });
      });
    ctx.textAlign = 'center';
  }

  /* ---- The kinds of question ---- */

  /** The Colosseum at dusk: three curved rows of arches and the broken outer wall. */
  function colosseum(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 500);
    sky.addColorStop(0, '#22336f');
    sky.addColorStop(0.55, '#d9835f');
    sky.addColorStop(1, '#ffd9a0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDE, TALL);
    const sun = ctx.createRadialGradient(1010, 352, 10, 1010, 352, 330);
    sun.addColorStop(0, '#fff3cf');
    sun.addColorStop(0.16, '#ffe0a0aa');
    sun.addColorStop(1, '#ffd08a00');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, WIDE, TALL);

    const radius = 440;
    // A point on the round wall: `turn` runs round it, `up` is the height.
    const at = (turn, up) => [
      MIDDLE + Math.sin(turn) * radius,
      438 + Math.cos(turn) * 48 - up * (0.9 + Math.cos(turn) * 0.1),
    ];
    const edge = Math.PI / 2;
    // The outer wall stands full height on the left and has fallen on the right.
    const topAt = (turn) => (turn < 0.12 ? 372 : turn < 0.3 ? 372 - (turn - 0.12) * 610 : 262);

    ctx.fillStyle = '#6b4a35';
    ctx.fillRect(0, 446, WIDE, TALL - 446);
    // The far side of the ring, seen over the low wall.
    ctx.fillStyle = '#8a5a3c';
    ctx.beginPath();
    ctx.ellipse(MIDDLE, 196, radius * 0.97, 58, 0, 0, Math.PI * 2);
    ctx.fill();

    const stone = ctx.createLinearGradient(MIDDLE - radius, 0, MIDDLE + radius, 0);
    stone.addColorStop(0, '#a8754c');
    stone.addColorStop(0.35, '#efc48d');
    stone.addColorStop(0.7, '#cf9862');
    stone.addColorStop(1, '#80543a');
    ctx.fillStyle = stone;
    ctx.beginPath();
    for (let i = 0; i <= 60; i += 1) ctx.lineTo(...at(-edge + (Math.PI * i) / 60, 0));
    for (let i = 60; i >= 0; i -= 1) {
      const turn = -edge + (Math.PI * i) / 60;
      ctx.lineTo(...at(turn, topAt(turn)));
    }
    ctx.fill();

    // Arches narrow towards the sides, as they would on a round building.
    ctx.fillStyle = '#4a2a22';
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
    ctx.strokeStyle = '#ffe2b4';
    ctx.lineWidth = 6;
    for (const up of [84, 168, 256]) {
      ctx.beginPath();
      for (let i = 0; i <= 60; i += 1) ctx.lineTo(...at(-edge + (Math.PI * i) / 60, up));
      ctx.stroke();
    }
  }

  function picture(ctx) {
    colosseum(ctx);
    box(ctx, 'rgba(6,5,20,0.9)', 0, 500, WIDE, 120, 0);
    write(ctx, 'Which monument ?', MIDDLE, 562, { size: 60, color: '#ffffff' });
  }

  function video(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, TALL);
    sky.addColorStop(0, css('void'));
    sky.addColorStop(1, css('secondary'));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDE, TALL);
    disc(ctx, css('primary'), MIDDLE, 420, 190);
    const hills = (from, tall, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, TALL);
      for (let x = 0; x <= WIDE; x += 20)
        ctx.lineTo(x, from + Math.sin(x * 0.011 + from) * tall + Math.sin(x * 0.031) * tall * 0.35);
      ctx.lineTo(WIDE, TALL);
      ctx.fill();
    };
    hills(424, 40, mix('secondary', 'void', 0.62));
    hills(486, 30, css('void'));
    disc(ctx, '#ffffff', MIDDLE, 262, 104);
    ctx.fillStyle = css('void');
    ctx.beginPath();
    ctx.moveTo(MIDDLE - 32, 206);
    ctx.lineTo(MIDDLE + 62, 262);
    ctx.lineTo(MIDDLE - 32, 318);
    ctx.fill();
    box(ctx, 'rgba(255,255,255,0.3)', 80, 552, WIDE - 160, 20, 10);
    box(ctx, css('primary'), 80, 552, (WIDE - 160) * 0.42, 20, 10);
    disc(ctx, '#ffffff', 80 + (WIDE - 160) * 0.42, 562, 22);
  }

  function hints(ctx) {
    ground(ctx);
    write(ctx, 'Who am I?', MIDDLE, 92, { size: 82, weight: 800 });
    [
      ['I sleep standing up', 30],
      ['I have a very long neck', 20],
      ['Next hint', 10],
    ].forEach(([hint, points], i) => {
      const y = 172 + i * 142;
      const isNow = i === 1;
      box(ctx, isNow ? css('primary') : mix('raised', 'text', 0.06), 90, y, WIDE - 180, 118, 32);
      const color = css(isNow ? 'void' : 'text');
      ctx.textAlign = 'left';
      write(ctx, hint, 136, y + 62, { size: 48, color, room: 830 });
      ctx.textAlign = 'right';
      write(ctx, String(points), WIDE - 136, y + 63, { size: 60, weight: 850, color });
    });
    ctx.textAlign = 'center';
  }

  /* ---- The laptop: the quiz master's desk ---- */

  function dashboard({ ctx, width, height, texture }, { round, names, time = '0:30' }) {
    ctx.setTransform(width / 768, 0, 0, height / 480, 0, 0);
    ctx.textBaseline = 'middle';
    const face = FONT;
    const label = (text, x, y, size, color, align = 'left', room = 400) => {
      ctx.textAlign = align;
      write(ctx, text, x, y, { size, color, room, face });
    };
    ctx.fillStyle = css('void');
    ctx.fillRect(0, 0, 768, 480);
    box(ctx, css('panel'), 22, 22, 474, 270, 22);
    box(ctx, css('panel'), 22, 310, 474, 148, 22);
    box(ctx, css('panel'), 514, 22, 232, 436, 22);
    label(round.lines[0], 48, 66, 29, css('text'));
    label(round.lines[1], 48, 104, 29, css('text'));
    label(time, 46, 172, 80, css('primary'));
    [
      ['Pause', 'primary', 'void', 48],
      ['Answer', 'raised', 'text', 192],
      ['Next', 'raised', 'text', 336],
    ].forEach(([text, fill, ink, x]) => {
      box(ctx, css(fill), x, 224, 130, 50, 14);
      label(text, x + 65, 250, 22, css(ink), 'center', 120);
    });
    names.slice(0, 2).forEach((name, i) => {
      const y = 328 + i * 62;
      label(name, 48, y + 25, 25, css('text'), 'left', 170);
      box(ctx, css('success'), 236, y, 110, 50, 14);
      box(ctx, css('secondary'), 360, y, 110, 50, 14);
      label('+10', 291, y + 26, 25, css('void'), 'center', 100);
      label('-5', 415, y + 26, 25, '#ffffff', 'center', 100);
    });
    names.forEach((name, i) => {
      const y = 42 + i * 67;
      box(ctx, css('raised'), 532, y, 196, 54, 14);
      label(name, 550, y + 28, 24, css('text'), 'left', 130);
      disc(ctx, css('success'), 702, y + 27, 9);
    });
    texture.needsUpdate = true;
  }

  const slides = [(ctx, round) => question(ctx, round, 1), picture, video, hints];

  return {
    /** Letters everything but the laptop in another font. */
    setFont(next = FONT) {
      font = next;
    },
    dashboard,
    /** Draws one of the pictures below on the big screen. */
    show(surface, name, ...details) {
      const ctx = open(surface);
      const pictures = {
        title,
        themes,
        joining,
        question,
        buzzed,
        invite,
        number,
        answer,
        correct,
        winner,
        scores,
        slide: (_, index, round) => slides[index](ctx, round),
        draft(_, time, round) {
          const swept = smooth(clamp01((time - PRELUDE.design) / 0.8));
          if (swept < 1) draft(ctx, time, round);
          designed(ctx, swept, round);
        },
      };
      pictures[name](ctx, ...details);
      surface.texture.needsUpdate = true;
    },
  };
}
