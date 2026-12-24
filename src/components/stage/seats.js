import * as THREE from 'three';
import { inkOn } from '../../utils/colour.js';
import { ordinal } from '../../utils/format.js';
import { membersOf } from '../../utils/quizFactory.js';
import { clapping, createFigures, POSES } from './figures.js';
import { CAST } from './people.js';
import { createDesks } from './setPieces.js';
import { clamp01 } from './shapes.js';
import { fitText, FONT, nameLines } from './type.js';

/** The teams: a desk each, its players behind it and what its front shows. */

// For themes that give every team a colour of its own.
const TEAM_COLORS = [
  '#e8434d',
  '#2f7bf6',
  '#f0a30a',
  '#2ba86b',
  '#8c5bf0',
  '#ea5a9c',
  '#10a7bb',
  '#f26d2c',
  '#7ba820',
  '#5663ea',
  '#b46a3a',
  '#66788f',
];
const PLAYER_SIZE = 0.88;
const BUZZER_X = -0.58;
// The hand stays on the buzzer for this long, and then goes up.
const PRESS = 2.4;

export function createSeats(arena) {
  const { palette, css } = arena;
  const figures = createFigures(arena);
  const makeDesk = createDesks(arena);
  const mix = (a, b, t) => `#${palette[a].clone().lerp(palette[b], t).getHexString()}`;

  // The lettering on the desks, which a theme can change.
  let font = FONT;

  const colorOf = (look) => new THREE.Color(TEAM_COLORS[look % TEAM_COLORS.length]);

  /**
   * The people of a team. `look` picks their faces, so that no two teams look the same,
   * unless the team brings `faces` of its own.
   */
  function makePlayers(team, look) {
    return membersOf(team).map((kind, m) => {
      const faces = CAST[kind];
      // The second player starts further along, so a pair never looks alike.
      return figures.makePerson({
        ...(team.faces?.[m] || faces[(look + m * 3) % faces.length]),
        light: (look + m) % 2 === 1,
        shirt: TEAM_COLORS[look % TEAM_COLORS.length],
      });
    });
  }

  function makeSeat(team, look) {
    const desk = makeDesk(BUZZER_X);
    const people = new THREE.Group();
    desk.group.add(people);
    const members = makePlayers(team, look);
    members.forEach((person, m) => {
      const x = members.length === 1 ? 0 : [-0.42, 0.42][m];
      person.group.position.set(x, 0.05, -0.52);
      person.group.scale.setScalar(PLAYER_SIZE);
      people.add(person.group);
    });
    return {
      desk,
      group: desk.group,
      people,
      members,
      look,
      players: membersOf(team).join(),
      // How far up they stand from behind the desk, and how fast they are rising.
      here: 1,
      rising: 0,
      lift: 0,
      on: 0,
      placed: false,
      buzzAt: -99,
      joyAt: -99,
      sadAt: -99,
      cameAt: -99,
      // What the team just won or lost, like "+10". It shows before the new score.
      gain: '',
      gainAt: -99,
      // How far it has sunk into the stage, from 0 to 1.
      sunk: 0,
      // The team's own colour, if the theme gives every team one.
      own: null,
      photo: null,
      photoSrc: '',
      drawn: '',
    };
  }

  /* ---- What the front of a desk shows ---- */

  const TONES = {
    idle: () => [mix('raised', 'text', 0.05), mix('raised', 'void', 0.62), 'text', 'primary'],
    away: () => [mix('raised', 'void', 0.6), mix('raised', 'void', 0.86), 'muted', 'muted'],
    lead: () => [mix('primary', 'text', 0.18), mix('primary', 'void', 0.14), 'void', 'void'],
    buzz: () => [mix('secondary', 'text', 0.12), mix('secondary', 'void', 0.18), 'buzz', 'buzz'],
    win: () => [mix('success', 'text', 0.12), mix('success', 'void', 0.12), 'void', 'void'],
  };
  function inkOf(name) {
    if (name === 'buzz') return inkOn(css('secondary'), css('void'));
    return name === 'muted' ? mix('text', 'void', 0.45) : css(name);
  }

  /** `place` is written beside the score, unless it is 0. `gain` stands in for the score. */
  function drawFront(seat, team, { tone, place = 0, gain = '' }) {
    const score = team.hideScore ? '' : gain || String(Number(team.score) || 0);
    const stamp = [team.name, score, tone, place, Boolean(seat.photo)].join('|');
    if (seat.drawn === stamp) return;
    seat.drawn = stamp;
    const { ctx, width, height, texture } = seat.desk.front;
    const [top, low, words, number] = TONES[tone]();
    const light = ctx.createLinearGradient(0, 0, 0, height);
    light.addColorStop(0, top);
    light.addColorStop(1, low);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, height);
    ctx.textBaseline = 'middle';

    let left = 0;
    if (seat.photo) {
      const { width: w, height: h } = seat.photo;
      const edge = 380;
      const crop = Math.min(w, h);
      const y = (height - edge) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(50, y, edge, edge, 64);
      ctx.clip();
      ctx.drawImage(seat.photo, (w - crop) / 2, (h - crop) / 2, crop, crop, 50, y, edge, edge);
      ctx.restore();
      left = 400;
    }
    const middle = left + (width - left) / 2;
    const room = width - left - 100;

    ctx.textAlign = 'center';
    ctx.fillStyle = inkOf(words);
    const lines = nameLines(ctx, team.name, { least: 92, room, font });
    const longest = lines.reduce((a, b) => (b.length > a.length ? b : a));
    const most = lines.length > 1 ? 104 : team.hideScore ? 150 : 128;
    const { size } = fitText(ctx, longest, { most, least: 56, room, font });
    const centre = height * (team.hideScore ? 0.5 : lines.length > 1 ? 0.3 : 0.32);
    lines.forEach((line, i) => {
      const y = centre + (i - (lines.length - 1) / 2) * size * 1.12;
      ctx.fillText(fitText(ctx, line, { most: size, least: 56, room, font }).text, middle, y);
    });

    if (!team.hideScore) {
      const y = height * (lines.length > 1 ? 0.77 : 0.71);
      const tall = (lines.length > 1 ? 184 : 212) * (gain ? 1.12 : 1);
      ctx.fillStyle = inkOf(number);
      if (!place || gain) {
        ctx.fillText(
          fitText(ctx, score, { weight: 800, most: tall, least: 80, room, font }).text,
          middle,
          y,
        );
      } else {
        // The place in a small label, then the score.
        const label = ordinal(place);
        ctx.font = `800 84px ${font}`;
        const chip = ctx.measureText(label).width + 64;
        const shown = fitText(ctx, score, {
          weight: 800,
          most: tall,
          least: 80,
          room: room - chip - 40,
          font,
        });
        const wide = ctx.measureText(shown.text).width;
        const from = middle - (chip + 40 + wide) / 2;
        ctx.fillText(shown.text, from + chip + 40 + wide / 2, y);
        ctx.fillStyle = tone === 'lead' ? css('void') : mix('raised', 'text', 0.2);
        ctx.beginPath();
        ctx.roundRect(from, y - 66, chip, 128, 64);
        ctx.fill();
        ctx.fillStyle = css(tone === 'lead' ? 'primary' : 'text');
        ctx.font = `800 84px ${font}`;
        ctx.fillText(label, from + chip / 2, y + 2);
      }
    }
    texture.needsUpdate = true;
  }

  function loadPhoto(seat, src, onReady) {
    seat.photoSrc = src || '';
    seat.photo = null;
    if (!src) return;
    const image = new Image();
    image.onload = () => {
      if (seat.photoSrc !== src) return;
      seat.photo = image;
      onReady();
    };
    image.src = src;
  }

  /* ---- What the players do ---- */

  const point = new THREE.Vector3();
  /** The top of the buzzer, where the hand comes down and the lightning strikes. */
  const buzzerOf = (seat, into = point) => seat.group.localToWorld(into.set(BUZZER_X, 1.31, 0.1));

  /**
   * Lets the players act out a `mood` that began `since` seconds ago. `toward` is where
   * the action is: -1 to their left on the screen, 1 to their right, 0 for nowhere.
   * `talk` lets the first player speak, and jumps end after `jumps` seconds.
   */
  function act(
    seat,
    delta,
    clock,
    { mood = 'idle', since = 99, toward = 0, talk = 0, jumps = Infinity },
  ) {
    seat.members.forEach((person, m) => {
      const alone = seat.members.length === 1;
      let move = { speed: 7 };
      person.target = person.wears.host ? POSES.hostTalk : POSES.rest;
      person.lookTarget = toward * 0.7 || Math.sin(clock * 0.6 + seat.look * 2 + m * 3) * 0.26;
      if (mood === 'cheer') {
        const left = clamp01(since * 3) * clamp01((jumps - since) * 2);
        const hop = Math.abs(Math.sin(since * 6.2 + m * 0.9)) * left;
        person.target = POSES.cheer;
        person.lookTarget = alone ? 0 : m ? -0.22 : 0.22;
        move = { speed: 13, happy: 1, bounce: hop * 0.24 };
      } else if (mood === 'clap') {
        person.target = clapping(clock, seat.look + m);
        move = { speed: 20, happy: 0.35 };
      } else if (mood === 'sad') {
        person.lookTarget = 0;
        move = { speed: 5, sad: 1 };
      } else if (mood === 'buzz' && m === 0) {
        const pressing = since < PRESS;
        person.target = pressing ? POSES.slam : POSES.raise;
        person.lookTarget = 0.1;
        move = {
          speed: pressing ? 17 : 9,
          happy: since < PRESS + 1 ? 1 : 0.3,
          lean: pressing ? 0.26 : 0,
          reach: pressing ? buzzerOf(seat) : null,
          talk,
        };
      } else if (mood === 'buzz') {
        const glad = since < PRESS;
        if (glad) person.target = POSES.punch;
        person.lookTarget = glad ? 0.1 : -0.5;
        move = { speed: 13, happy: glad ? 1 : 0.2 };
      } else if (
        !toward &&
        !person.wears.host &&
        (seat.look + m + Math.floor(clock / 7)) % 3 === 0
      ) {
        person.target = POSES.think;
      }
      figures.movePerson(person, delta, clock, move);
    });
  }

  return {
    figures,
    colorOf,
    makePlayers,
    makeSeat,
    drawFront,
    loadPhoto,
    buzzerOf,
    act,
    /** Letters the desks in another font. Draw them again afterwards. */
    setFont(next = FONT) {
      font = next;
    },
  };
}
