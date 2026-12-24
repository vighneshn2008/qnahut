import { createSynth } from './synth.js';

const between = (low, high) => low + Math.random() * (high - low);

/* ---- What the effects are put together from ---- */

/** Air that is pushed aside, from one side of the room to the other. */
function whoosh(kit, options = {}) {
  const { at = 0, length = 0.6, level = 1, pitch = [260, 2800, 420], pan = [-0.7, 0.7] } = options;
  kit.noise({
    at,
    length,
    level: 0.8 * level,
    attack: length * 0.5,
    slow: true,
    filters: [['bandpass', pitch, 1.1]],
    pan,
    wet: 0.35,
  });
}

/** Something very heavy lands. */
function boom(kit, { at = 0, level = 1 } = {}) {
  kit.tone({ pitch: [165, 48, 34], glide: 0.34, at, length: 1.5, level: 0.8 * level });
  kit.noise({
    at,
    length: 0.55,
    level: 0.5 * level,
    filters: [['lowpass', [2200, 130]]],
    wet: 0.6,
  });
  kit.noise({
    at,
    length: 0.05,
    level: 0.34 * level,
    attack: 0.001,
    filters: [['highpass', 2400]],
    wet: 0.5,
  });
}

/** A big cymbal. */
function crash(kit, { at = 0, length = 2, level = 1 } = {}) {
  const airy = { at, length, attack: 0.002, wet: 0.4 };
  kit.noise({ ...airy, level: 0.2 * level, filters: [['highpass', 4800]] });
  kit.noise({
    ...airy,
    length: length * 0.6,
    level: 0.13 * level,
    filters: [['bandpass', 3200, 0.8]],
  });
  for (const pitch of [1726, 2431, 3063, 4153])
    kit.tone({
      ...airy,
      type: 'square',
      pitch,
      length: length * 0.6,
      level: 0.012 * level,
      filters: [['highpass', 5000]],
    });
}

/** Sparks that spit and crackle. */
function crackle(kit, { at = 0, length = 0.8, level = 1 } = {}) {
  kit.sparks({ at, length, level: 0.5 * level, attack: 0.002, hold: length * 0.3, slow: true });
}

/** Electricity that jumps across. */
function arc(kit, { at = 0, length = 0.3, level = 1 } = {}) {
  for (const pan of [-0.4, 0.4])
    kit.tone({
      type: 'sawtooth',
      pitch: Array.from({ length: Math.ceil(length / 0.024) }, () => between(90, 1900)),
      jumps: true,
      at,
      length,
      level: 0.13 * level,
      attack: 0.001,
      hold: length * 0.5,
      filters: [['highpass', 600]],
      pan,
      wet: 0.15,
    });
}

/** Lightning that strikes right here: it cracks, tears the air open and rolls away. */
function thunder(kit, { at = 0, level = 1, roll = 2.6 } = {}) {
  const cracks = [
    [0, 1],
    [0.035, 0.55],
    [0.08, 0.75],
    [0.15, 0.4],
    [0.24, 0.3],
  ];
  for (const [wait, part] of cracks)
    kit.noise({
      at: at + wait,
      length: 0.09 + wait * 0.4,
      level: 0.62 * part * level,
      attack: 0.001,
      filters: [['highpass', 1100 - wait * 2600]],
      pan: between(-0.4, 0.4),
      wet: 0.5,
    });
  arc(kit, { at, length: 0.26, level });
  kit.noise({
    at,
    length: 1.1,
    level: 0.6 * level,
    filters: [['lowpass', [5200, 700, 160]]],
    wet: 0.5,
  });
  kit.tone({ pitch: [96, 30], glide: 0.5, at, length: 1.1, level: 0.6 * level });
  if (!roll) return;
  kit.rumble({
    at: at + 0.06,
    length: roll,
    level: 0.8 * level,
    attack: 0.2,
    slow: true,
    filters: [['lowpass', [1400, 420, 200]]],
    tremble: [5.3, 0.75],
  });
  // The hills answer.
  kit.rumble({
    at: at + roll * 0.4,
    length: roll * 0.8,
    level: 0.4 * level,
    attack: 0.35,
    slow: true,
    filters: [['lowpass', 260]],
    tremble: [3.1, 0.8],
    pan: [-0.6, 0.6],
  });
}

/** A jet of fire. */
function flame(kit, { at = 0, length = 1.3, level = 1, attack = 0.12 } = {}) {
  kit.rumble({
    at,
    length,
    level: 0.75 * level,
    attack,
    slow: true,
    filters: [['highpass', 110]],
    tremble: [13, 0.55],
  });
  kit.noise({
    at,
    length,
    level: 0.3 * level,
    attack,
    filters: [['bandpass', [500, 1500, 380], 0.6]],
    tremble: [17, 0.6],
    wet: 0.4,
  });
}

/** Rockets that whistle up, burst and rain down. They climb as long as those on the stage. */
function rockets(kit, { at = 0, count = 3, every = 0.3, level = 1 } = {}) {
  for (let i = 0; i < count; i += 1) {
    const start = at + i * every;
    const bang = start + 0.55;
    const pan = between(-0.8, 0.8);
    kit.tone({
      pitch: [between(500, 700), between(1500, 2100)],
      at: start,
      length: 0.55,
      level: 0.024 * level,
      attack: 0.25,
      pan,
      wet: 0.5,
    });
    kit.noise({
      at: bang,
      length: 0.5,
      level: 0.4 * level,
      attack: 0.002,
      filters: [['lowpass', [2600, 180]]],
      pan,
      wet: 0.7,
    });
    kit.tone({ pitch: [120, 45], glide: 0.15, at: bang, length: 0.35, level: 0.3 * level, pan });
    crackle(kit, { at: bang + 0.12, length: 0.6, level: 0.5 * level });
  }
}

/** The room goes wild: it claps, roars and shouts. */
function cheer(kit, { at = 0, length = 2.6, level = 1 } = {}) {
  const hold = length * 0.35;
  kit.claps({ at, length, level: 0.6 * level, attack: 0.25, hold, slow: true });
  kit.noise({
    at,
    length,
    level: 0.24 * level,
    attack: 0.35,
    hold,
    slow: true,
    filters: [['bandpass', [700, 1150, 800], 0.8]],
    tremble: [4.3, 0.35],
    wet: 0.6,
  });
  for (let i = 0; i < 9; i += 1) {
    const pitch = between(185, 500);
    kit.tone({
      type: 'sawtooth',
      pitch: [pitch, pitch * between(1.2, 1.5), pitch * between(0.8, 1)],
      at: at + between(0, 0.4),
      length: length * between(0.45, 0.9),
      level: 0.065 * level,
      attack: 0.14,
      slow: true,
      filters: [
        ['bandpass', [720, 1050, 760], 2.6],
        ['lowpass', 2600],
      ],
      pan: between(-0.8, 0.8),
      wet: 0.9,
    });
  }
}

/** A few brass players on one chord. */
function brass(kit, { at = 0, pitches, length = 0.5, level = 1 }) {
  for (const pitch of pitches)
    kit.tone({
      type: 'sawtooth',
      pitch,
      spread: 8,
      at,
      length,
      level: 0.13 * level,
      attack: 0.025,
      hold: length * 0.5,
      filters: [['lowpass', [800, 3600, 2200, 900], 0.9]],
      wet: 0.45,
    });
}

/** Little bells, one after another. */
function bells(kit, { at = 0, pitches, every = 0.085, length = 0.5, last = 1.5, level = 1 }) {
  pitches.forEach((pitch, i) => {
    const isLast = i === pitches.length - 1;
    kit.bell({
      pitch,
      at: at + i * every,
      length: isLast ? last : length,
      level: 0.2 * level,
      wet: 0.4,
    });
  });
}

/** What is left hanging in the air after something wonderful. */
function glitter(kit, { at = 0, length = 0.9, count = 10, level = 1 } = {}) {
  for (let i = 0; i < count; i += 1)
    kit.bell({
      pitch: [2093, 2349, 2637, 3136, 3520, 4186][Math.floor(Math.random() * 6)],
      ratio: 2.76,
      bright: 0.6,
      at: at + (i / count) * length + between(0, 0.04),
      length: between(0.25, 0.6),
      level: between(0.015, 0.05) * level,
      pan: between(-0.8, 0.8),
      wet: 0.7,
    });
}

/** Everything electric goes out at once. */
function powerDown(kit, { at = 0, level = 1 } = {}) {
  kit.tone({
    type: 'sawtooth',
    pitch: [440, 120, 26],
    at,
    length: 1.1,
    level: 0.16 * level,
    hold: 0.3,
    filters: [['lowpass', [1800, 500, 90]]],
  });
  arc(kit, { at, length: 0.3, level });
  crackle(kit, { at: at + 0.05, length: 0.9, level });
}

const C_MAJOR = [262, 330, 392, 523];

/* ---- The effects ---- */

const SOUNDS = {
  /** A studio buzzer: its thump, its bell and its buzz. */
  buzzer(kit) {
    kit.tone({ pitch: [170, 48], glide: 0.2, length: 0.3, level: 0.6 });
    for (const pitch of [147, 220])
      kit.tone({
        type: 'square',
        pitch,
        spread: 11,
        length: 0.42,
        level: 0.1,
        hold: 0.26,
        filters: [['lowpass', 1900]],
      });
    kit.bell({ pitch: 880, at: 0.02, length: 0.9, level: 0.16 });
    kit.bell({ pitch: 1320, at: 0.02, length: 0.7, level: 0.08 });
  },

  /** The first buzz, on the big screen: lightning strikes the team's buzzer. */
  buzz(kit) {
    SOUNDS.buzzer(kit);
    thunder(kit, { level: 0.95 });
    thunder(kit, { at: 0.12, level: 0.4, roll: 0 });
    flame(kit, { at: 0.08, length: 1.5, level: 0.8 });
    crackle(kit, { at: 0.2, length: 1.2 });
  },

  /** The press on a team's own phone, for a small speaker right in front of them. */
  press(kit) {
    SOUNDS.buzzer(kit);
    thunder(kit, { level: 0.7, roll: 0 });
    crackle(kit, { at: 0.1, length: 0.7 });
  },

  /** That phone was the first. */
  first(kit) {
    brass(kit, { pitches: [523, 659, 784], length: 0.24, level: 0.7 });
    brass(kit, { at: 0.2, pitches: [659, 784, 1047], length: 0.8, level: 0.8 });
    bells(kit, { at: 0.2, pitches: [1047, 1319, 1568, 2093], every: 0.06, last: 1.1 });
    glitter(kit, { at: 0.35 });
  },

  /** New points on a phone. */
  points(kit) {
    bells(kit, { pitches: [784, 988, 1175, 1568], every: 0.07, last: 1.2, level: 1.2 });
    glitter(kit, { at: 0.2, count: 8 });
  },

  /** A wrong answer on a phone. */
  fizzle(kit) {
    powerDown(kit, { level: 1.3 });
    kit.noise({ length: 0.9, level: 0.12, attack: 0.05, filters: [['bandpass', [2400, 500], 1]] });
  },

  /** It is this phone's turn now. */
  turn(kit) {
    bells(kit, { pitches: [587, 784], every: 0.14, last: 1, level: 1.1 });
  },

  /** Right, and with `isBig` the whole room joins in. */
  correct(kit, isBig = false) {
    bells(kit, { pitches: [523, 659, 784, 1047], level: isBig ? 1.25 : 1 });
    for (const pitch of [262, 330, 392])
      kit.tone({ type: 'triangle', pitch, spread: 6, at: 0.25, length: 1.2, level: 0.1 });
    glitter(kit, { at: 0.3 });
    if (!isBig) return;
    boom(kit, { level: 0.65 });
    crash(kit, { level: 0.55 });
    flame(kit, { at: 0.05, level: 0.6 });
    cheer(kit, { at: 0.2, length: 2.8 });
    rockets(kit, { at: 0.05, count: 4, every: 0.18, level: 0.6 });
  },

  /** Wrong: two falling notes. With `isBig` the power fails as well. */
  wrong(kit, isBig = false) {
    const notes = [
      [0, 208, 196, 0.3],
      [0.27, 156, 131, 0.75],
    ];
    for (const [at, from, to, length] of notes)
      kit.tone({
        type: 'sawtooth',
        pitch: [from, to],
        spread: 12,
        at,
        length,
        level: 0.24,
        hold: length * 0.5,
        filters: [['lowpass', [1700, 600]]],
      });
    if (!isBig) return;
    powerDown(kit);
    boom(kit, { level: 0.45 });
  },

  /** The question goes on to the next team. */
  passed(kit) {
    whoosh(kit, { length: 0.5 });
    bells(kit, { at: 0.22, pitches: [392, 523], every: 0.13, last: 1.1, level: 1.1 });
  },

  /** A team locks in its pounce. */
  pounce(kit) {
    kit.tone({ pitch: [260, 95], glide: 0.07, length: 0.2, level: 0.9 });
    kit.noise({ length: 0.04, level: 0.6, attack: 0.001, filters: [['highpass', 2000]] });
    kit.bell({ pitch: 1175, at: 0.05, length: 0.6, level: 0.16 });
  },

  /** A new question comes up. */
  question(kit) {
    whoosh(kit, { length: 0.34, level: 0.5, pitch: [500, 3400, 1200] });
  },

  /** The answer comes up. */
  answer(kit) {
    whoosh(kit, { length: 0.36, level: 0.7, pitch: [400, 4200] });
    boom(kit, { at: 0.1, level: 0.55 });
    bells(kit, { at: 0.12, pitches: [784, 988, 1175, 1568], every: 0.055, last: 1.6 });
    glitter(kit, { at: 0.35, length: 1.1, count: 12 });
  },

  /** One of the last seconds. */
  tick(kit, isLast = false) {
    const pitch = isLast ? 1760 : 1175;
    kit.tone({ pitch: [pitch * 1.5, pitch], glide: 0.012, length: 0.12, level: 0.45, wet: 0.35 });
    kit.noise({ length: 0.03, level: 0.5, attack: 0.001, filters: [['bandpass', 3000, 2]] });
  },

  /** Nobody knew it in time. */
  timeUp(kit) {
    kit.bell({ pitch: 98, ratio: 1.41, bright: 5, length: 2.6, level: 0.5, wet: 0.6 });
    boom(kit, { level: 0.7 });
    brass(kit, { pitches: [139, 147, 208], length: 0.95, level: 1.3 });
  },

  /** A phone has joined, the `count`th one. */
  join(kit, count = 1) {
    const step = [1, 1.122, 1.26, 1.498, 1.682][(count - 1) % 5];
    kit.tone({ pitch: [220, 700], glide: 0.1, length: 0.14, level: 0.25 });
    kit.noise({ length: 0.3, level: 0.16, attack: 0.03, filters: [['bandpass', [900, 3600], 1]] });
    bells(kit, { at: 0.07, pitches: [523 * step, 784 * step], every: 0.07, last: 1 });
  },

  /**
   * A new round. Something comes closer for `lands` seconds, and then its name hits the
   * board: in a storm (0), as a comet (1) or in a wall of fire (2).
   */
  round(kit, kind = 0, lands = 0) {
    if (lands) {
      kit.noise({
        length: lands + 0.06,
        level: 0.3,
        attack: lands,
        filters: [['bandpass', [180, 5200], 1.3]],
      });
      kit.tone({
        type: 'sawtooth',
        pitch: [65, 262],
        spread: 14,
        length: lands + 0.04,
        level: 0.12,
        attack: lands * 0.94,
        filters: [['lowpass', [260, 3600]]],
      });
    }
    boom(kit, { at: lands });
    crash(kit, { at: lands, length: 2.4 });
    brass(kit, { at: lands, pitches: C_MAJOR, length: 1.1 });
    if (kind === 0) {
      thunder(kit, { at: lands, level: 0.9 });
      thunder(kit, { at: lands + 0.34, level: 0.5, roll: 0 });
    } else if (kind === 1) {
      if (lands) {
        const flight = { at: lands - 0.62, length: 0.62 };
        kit.tone({ ...flight, pitch: [2700, 480], level: 0.12, attack: 0.5, pan: [0.9, 0] });
        whoosh(kit, { ...flight, level: 1.3, pitch: [3400, 700], pan: [0.9, 0] });
      }
      crackle(kit, { at: lands, length: 1.6, level: 1.2 });
      flame(kit, { at: lands, length: 1.6 });
    } else {
      flame(kit, { at: 0.1, length: lands + 1.5, attack: Math.max(0.1, lands), level: 1.5 });
      crackle(kit, { at: lands * 0.4, length: lands + 0.8 });
    }
    cheer(kit, { at: lands + 0.25, length: 2.4, level: 0.75 });
  },

  /** Meet the teams. */
  welcome(kit) {
    whoosh(kit, { length: 0.45 });
    boom(kit, { at: 0.35, level: 0.8 });
    brass(kit, { at: 0.35, pitches: [196, 262, 330, 392], length: 1 });
    crash(kit, { at: 0.35, level: 0.6 });
    rockets(kit, { at: 0.35, count: 4, every: 0.17, level: 0.7 });
  },

  /** One team is introduced, a step higher every time. */
  hello(kit, index = 0) {
    const step = 2 ** ([0, 2, 4, 5, 7, 9][index % 6] / 12);
    const chord = [131, 196, 262, 330].map((pitch) => pitch * step);
    whoosh(kit, { length: 0.5 });
    boom(kit, { at: 0.46, level: 0.75 });
    brass(kit, { at: 0.46, pitches: chord, length: 0.9 });
    crash(kit, { at: 0.46, level: 0.5 });
    flame(kit, { at: 0.46, level: 0.7 });
    bells(kit, { at: 0.54, pitches: chord.map((pitch) => pitch * 4), every: 0.06, level: 0.6 });
    cheer(kit, { at: 0.54, length: 2.2, level: 0.7 });
  },

  /** Everybody is here: the quiz begins. */
  salute(kit) {
    brass(kit, { pitches: [196, 262, 330], length: 0.2 });
    brass(kit, { at: 0.17, pitches: [196, 262, 330], length: 0.16 });
    SOUNDS.crown(kit, 0.34, 0.9);
  },

  /**
   * The scores: pillars grow from these moments on, each for `grows` seconds. The last
   * one belongs to the team in the lead.
   */
  scores(kit, starts, grows) {
    starts.forEach((at, i) => {
      const pitch = 131 * 2 ** ([0, 4, 7, 12, 16, 19, 24][Math.min(6, i)] / 12);
      const lands = at + grows;
      kit.tone({
        type: 'triangle',
        pitch: [pitch, pitch * 2],
        spread: 7,
        at,
        length: grows + 0.05,
        level: 0.12,
        attack: grows * 0.8,
      });
      whoosh(kit, { at, length: grows, level: 0.5, pitch: [300, 1800], pan: 0 });
      kit.tone({ pitch: [150, 60], glide: 0.09, at: lands, length: 0.3, level: 0.45 });
      kit.bell({ pitch: pitch * 4, at: lands, length: 0.6, level: 0.1 });
    });
    SOUNDS.crown(kit, starts.at(-1) + grows, 0.85);
  },

  /** Drums that get louder for `seconds`, until a name comes up. */
  drums(kit, seconds) {
    const hits = Math.round(seconds * 19);
    for (let i = 0; i < hits; i += 1) {
      const part = i / hits;
      const loud = 0.12 + 0.88 * part ** 1.7;
      const at = part * seconds + between(0, 0.006);
      kit.noise({
        at,
        length: 0.07,
        level: 0.16 * loud,
        attack: 0.002,
        filters: [['bandpass', 2300 + (i % 2) * 500, 0.7]],
        pan: i % 2 ? 0.25 : -0.25,
        wet: 0.2,
      });
      kit.tone({ pitch: [210, 165], at, length: 0.06, level: 0.13 * loud, wet: 0.1 });
      if (i % 3 === 0)
        kit.tone({ pitch: [104, 66], glide: 0.06, at, length: 0.2, level: 0.28 * loud });
    }
  },

  /** The team in this place comes up onto the podium. */
  place(kit, place) {
    if (place === 1) {
      SOUNDS.winner(kit);
      return;
    }
    boom(kit, { level: 0.8 });
    crash(kit, { level: 0.8 });
    brass(kit, { pitches: place === 2 ? [196, 294, 392, 494] : [175, 262, 349, 440], length: 1 });
    cheer(kit, { at: 0.15, length: 2.8, level: 0.85 });
  },

  /** The winners: a fanfare over fire, rockets and a room that won't stop cheering. */
  winner(kit) {
    boom(kit);
    crash(kit, { length: 2.6 });
    thunder(kit, { level: 0.6 });
    const notes = [
      [0, 0.17, [262, 330, 392]],
      [0.18, 0.11, [262, 330, 392]],
      [0.3, 0.11, [262, 330, 392]],
      [0.42, 0.36, [349, 440, 523]],
      [0.8, 0.34, [392, 494, 587]],
    ];
    for (const [at, length, pitches] of notes) brass(kit, { at, length, pitches, level: 1.15 });
    SOUNDS.crown(kit, 1.18, 1);
    cheer(kit, { at: 2.6, length: 5, level: 0.9 });
    rockets(kit, { at: 2.4, count: 7, every: 0.55, level: 0.8 });
    bells(kit, { at: 1.18, pitches: [1047, 1319, 1568, 2093, 2637], every: 0.08, last: 2 });
    glitter(kit, { at: 1.5, length: 2.4, count: 22 });
  },

  /** The last chord of a fanfare, and all that goes off with it. */
  crown(kit, at = 0, level = 1) {
    boom(kit, { at, level });
    crash(kit, { at, length: 2.6, level });
    brass(kit, { at, pitches: [131, ...C_MAJOR, 659], length: 1.6, level });
    flame(kit, { at, length: 1.6, level });
    rockets(kit, { at: at + 0.2, count: 5, every: 0.24, level: 0.8 * level });
    cheer(kit, { at: at + 0.15, length: 3.4, level });
  },

  /* ---- The opening ---- */

  /** An old lamp comes on. */
  flicker(kit) {
    arc(kit, { length: 0.16, level: 0.6 });
    arc(kit, { at: 0.3, length: 0.08, level: 0.4 });
    kit.tone({
      type: 'sawtooth',
      pitch: 100,
      at: 0.3,
      length: 1.6,
      level: 0.035,
      attack: 0.1,
      hold: 0.8,
      filters: [['lowpass', 700]],
    });
  },

  /** A whiteboard (0), a laptop (1) or a buzzer (2) is put down on the table. */
  land(kit, index = 0) {
    const level = [1, 0.75, 0.55][index];
    const pitch = [120, 170, 240][index];
    kit.tone({ pitch: [pitch, pitch * 0.4], glide: 0.09, length: 0.28, level: 0.8 * level });
    kit.noise({ length: 0.12, level: 0.5 * level, filters: [['lowpass', [2600, 240]]] });
    for (let i = 1; i < 4; i += 1)
      kit.noise({
        at: i * 0.075,
        length: 0.05,
        level: (0.2 * level) / i,
        filters: [['bandpass', 500 + pitch * 4, 3]],
      });
  },

  /** Duct tape comes off its roll, and is pressed down. */
  tape(kit, index = 0) {
    const pitch = 1500 + (index % 4) * 260;
    kit.noise({
      length: 0.36,
      level: 0.42,
      attack: 0.03,
      hold: 0.2,
      filters: [['bandpass', [pitch, pitch * 1.7], 1.4]],
      tremble: [68 + (index % 3) * 14, 0.92, 'sawtooth'],
      pan: index % 2 ? [-0.5, 0.5] : [0.5, -0.5],
      wet: 0.12,
    });
    kit.noise({ at: 0.35, length: 0.09, level: 0.5, filters: [['lowpass', [2400, 300]]] });
    kit.tone({ pitch: [150, 70], glide: 0.05, at: 0.35, length: 0.12, level: 0.35 });
  },

  /** It is not going to hold for much longer. */
  strain(kit) {
    kit.tone({
      type: 'sawtooth',
      pitch: [64, 82, 74, 108, 96, 140],
      length: 1.1,
      level: 0.8,
      attack: 0.3,
      hold: 0.6,
      filters: [['bandpass', [480, 760, 620, 1300], 7]],
      tremble: [23, 0.8, 'sawtooth'],
    });
    crackle(kit, { length: 1, level: 0.7 });
  },

  /** The tape tears, and everything flies apart. */
  snap(kit) {
    kit.noise({ length: 0.05, level: 0.8, attack: 0.001, filters: [['highpass', 1500]], wet: 0.6 });
    kit.noise({
      length: 0.5,
      level: 0.45,
      filters: [['bandpass', [3600, 900], 1]],
      tremble: [95, 0.9, 'sawtooth'],
    });
    boom(kit, { level: 0.75 });
    whoosh(kit, { at: 0.04, length: 0.9, level: 1.2 });
    for (let i = 0; i < 7; i += 1)
      kit.bell({
        pitch: between(300, 1500),
        ratio: 2.41,
        at: between(0.15, 1.1),
        length: between(0.1, 0.35),
        level: between(0.04, 0.12),
        pan: between(-0.9, 0.9),
      });
  },

  /** One of the hall's big lamps is switched on. */
  lamp(kit, index = 0) {
    const pan = [-0.6, 0.6, 0][index % 3];
    kit.noise({ length: 0.05, level: 0.6, attack: 0.001, filters: [['bandpass', 1500, 1.6]], pan });
    kit.tone({ pitch: [135, 44], glide: 0.12, length: 0.6, level: 0.75, pan, wet: 0.6 });
    kit.bell({ pitch: 310, ratio: 1.47, bright: 3, length: 0.7, level: 0.12, pan, wet: 0.7 });
    kit.tone({
      type: 'sawtooth',
      pitch: 100,
      at: 0.03,
      length: 0.7,
      level: 0.06,
      hold: 0.3,
      filters: [['lowpass', 900]],
      pan,
    });
  },

  /** A letter of the name lights up, each a step higher. */
  letter(kit, index = 0) {
    const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const pitch = 262 * 2 ** (steps[Math.min(index, steps.length - 1)] / 12);
    kit.bell({ pitch, ratio: 4, bright: 0.9, length: 0.8, level: 0.3, wet: 0.5 });
    kit.tone({ pitch: [190, 70], glide: 0.05, length: 0.16, level: 0.4 });
    crackle(kit, { length: 0.25 });
  },

  /** The show is on. */
  bang(kit) {
    thunder(kit, { level: 0.6 });
    SOUNDS.crown(kit, 0, 1.05);
  },

  /** The lights come on without a show. */
  open: (kit) => whoosh(kit, { length: 0.7 }),

  /** A key is typed. */
  type(kit) {
    const pitch = between(1300, 2300);
    kit.noise({
      length: 0.035,
      level: between(0.35, 0.6),
      attack: 0.001,
      filters: [['bandpass', pitch, 2.2]],
      pan: between(-0.3, 0.3),
      wet: 0.1,
    });
    kit.tone({ pitch: [pitch / 7, pitch / 12], length: 0.04, level: 0.2, wet: 0.1 });
  },

  /** The words that were typed turn into a finished slide. */
  design(kit) {
    whoosh(kit, { length: 0.55, pitch: [300, 4200] });
    boom(kit, { at: 0.5, level: 0.5 });
    bells(kit, { at: 0.5, pitches: [659, 880, 1109, 1319, 1760], every: 0.06, last: 1.5 });
    glitter(kit, { at: 0.6 });
  },

  /** Somebody touches a letter, and lightning strikes it. */
  zap(kit) {
    thunder(kit, { level: 0.55, roll: 0 });
    crackle(kit, { at: 0.08, length: 0.5 });
  },

  /** The set puts on other clothes. */
  theme(kit) {
    whoosh(kit, { length: 0.45, level: 0.8 });
    glitter(kit, { at: 0.12, length: 0.6 });
  },

  /** The tables rise. */
  rise(kit) {
    kit.tone({
      type: 'triangle',
      pitch: [98, 196],
      spread: 8,
      length: 0.9,
      level: 0.16,
      attack: 0.6,
    });
    boom(kit, { at: 0.8, level: 0.5 });
  },
};

/* ---- Playing them ---- */

// What waits longer than this for its page to be allowed to make sounds is over already.
const TOO_LATE = 350;
const nothing = () => {};

let synth = null;
let isOn = true;

function wakeUp() {
  if (synth.context.state !== 'running') synth.context.resume().catch(nothing);
}

/**
 * Gets ready to play. A browser only allows it once somebody has pressed something on the
 * page. `hasAudience` is for a page where people clap and cheer.
 */
export function wakeSound(hasAudience = false) {
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  if (!synth) {
    synth = createSynth(new AudioCtor());
    for (const type of ['pointerup', 'click', 'keydown'])
      window.addEventListener(type, wakeUp, { capture: true, passive: true });
  }
  if (hasAudience) window.setTimeout(synth.callAudience, 400);
  wakeUp();
}

/** Plays one of `SOUNDS` by its name. Returns what makes it stop early. */
export function playSound(name, ...details) {
  if (!isOn) return nothing;
  wakeSound();
  if (!synth) return nothing;
  if (synth.context.state === 'running') return synth.play(SOUNDS[name], ...details);

  const askedAt = performance.now();
  let stop = null;
  let isOver = false;
  synth.context
    .resume()
    .then(() => {
      if (!isOver && isOn && performance.now() - askedAt < TOO_LATE)
        stop = synth.play(SOUNDS[name], ...details);
    })
    .catch(nothing);
  return () => {
    isOver = true;
    stop?.();
  };
}

/** Fades out all that this page is playing. */
export const hush = () => synth?.hush();

/** Lets this page make sounds, or not. */
export function switchSound(next) {
  isOn = next;
  if (!isOn) hush();
}

let customBuzz = null;

/** The buzz heard in the room: the host's own sound if there is one. */
export function playBuzz(soundUrl) {
  if (!soundUrl) {
    playSound('buzz');
    return;
  }
  if (customBuzz?.src !== soundUrl) customBuzz = new Audio(soundUrl);
  customBuzz.currentTime = 0;
  customBuzz.play().catch(() => playSound('buzz'));
}

export { SOUNDS };
