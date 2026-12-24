/**
 * A small synthesiser. Every sound effect is made while it plays, so there are no sound
 * files to load. Times are in seconds, levels go from 0 to 1 and pitches are in hertz.
 */

// The curves of a sound may get close to nothing, but never reach it.
const SILENT = 0.0001;
const VOLUME = 0.86;

const listOf = (value) => (Array.isArray(value) ? value : [value]);

/**
 * Takes a setting through these values, all at the same distance from each other. It glides
 * from one to the next, or jumps.
 */
function run(param, values, from, length, jumps = false) {
  const list = listOf(values);
  param.setValueAtTime(list[0], from);
  list.slice(1).forEach((value, i) => {
    if (jumps) param.setValueAtTime(value, from + ((i + 1) * length) / list.length);
    else param.exponentialRampToValueAtTime(value, from + ((i + 1) * length) / (list.length - 1));
  });
}

/** Makes a recording as loud as it can be. */
function normalize(buffer) {
  let most = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1)
    for (const value of buffer.getChannelData(channel)) most = Math.max(most, Math.abs(value));
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i += 1) data[i] /= most;
  }
  return buffer;
}

/** Noise that is as loud as `shape` says for each part of it. A `soft` one is darker. */
function noiseOf(context, seconds, { shape = () => 1, soft = 0, channels = 1 } = {}) {
  const { sampleRate } = context;
  const buffer = context.createBuffer(channels, Math.ceil(sampleRate * seconds), sampleRate);
  for (let channel = 0; channel < channels; channel += 1) {
    const data = buffer.getChannelData(channel);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      last += (Math.random() * 2 - 1 - last) * (1 - soft);
      data[i] = last * shape(i / data.length);
    }
  }
  return buffer;
}

/**
 * Many little knocks, some near and most of them far away, and no two at the same pitch: an
 * audience that claps, or the crackle of sparks. A knock lasts `size` seconds, and rings
 * the more the closer `ring` is to 1.
 */
function knocksOf(context, seconds, { every, size, ring, pitches: [lowest, highest] }) {
  const { sampleRate } = context;
  const buffer = context.createBuffer(2, Math.ceil(sampleRate * seconds), sampleRate);
  const knock = Math.ceil(sampleRate * size);
  const decay = Float32Array.from({ length: knock }, (_, i) => Math.exp((-7 * i) / knock));
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let count = 0; count < seconds / every; count += 1) {
      const start = Math.floor(Math.random() * (data.length - knock));
      const near = 0.12 + 0.88 * Math.random() ** 3;
      const pitch = lowest + Math.random() * (highest - lowest);
      const turn = 2 * ring * Math.cos((2 * Math.PI * pitch) / sampleRate);
      let one = 0;
      let two = 0;
      for (let i = 0; i < knock; i += 1) {
        const value = (Math.random() * 2 - 1) * decay[i] + turn * one - ring * ring * two;
        two = one;
        one = value;
        data[start + i] += value * near;
      }
    }
  }
  return normalize(buffer);
}

/** Works on a real AudioContext, and on an offline one to look at what a sound is like. */
export function createSynth(context) {
  // Whatever comes together at a big moment, nothing distorts.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 9;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.2;
  const volume = context.createGain();
  volume.gain.value = VOLUME;
  limiter.connect(volume).connect(context.destination);

  // The hall that everything happens in.
  const hall = context.createConvolver();
  hall.buffer = noiseOf(context, 2.2, {
    shape: (part) => (1 - part) ** 3.4,
    soft: 0.45,
    channels: 2,
  });
  hall.connect(limiter);

  const hiss = noiseOf(context, 2);
  // Nearly all of this one is deep: thunder that rolls, and fire.
  const rumble = normalize(noiseOf(context, 3, { soft: 0.985 }));
  const sparks = knocksOf(context, 3, {
    every: 0.09,
    size: 0.02,
    ring: 0.7,
    pitches: [2400, 6500],
  });
  let claps = null;

  const linesTo = (nodes) =>
    nodes.map((node) => {
      const line = context.createGain();
      line.connect(node);
      return line;
    });
  const fade = ({ gain }) => {
    gain.setValueAtTime(gain.value, context.currentTime);
    gain.linearRampToValueAtTime(0, context.currentTime + 0.2);
  };
  // Each sound has two lines out, one of them into the hall, so that it can be faded as a
  // whole. They lead into these two, which all the sounds share.
  let shared = linesTo([limiter, hall]);
  let zero = 0;
  let near = null;
  let far = null;

  /** Several sources that play as one. */
  function together(sources) {
    const mix = context.createGain();
    mix.gain.value = 1 / Math.sqrt(sources.length);
    sources.forEach((source) => source.connect(mix));
    return {
      connect: (node) => mix.connect(node),
      start: (time) => sources.forEach((source) => source.start(time)),
      stop: (time) => sources.forEach((source) => source.stop(time)),
    };
  }

  function oscillator(type, pitch, from, length, { cents = 0, jumps } = {}) {
    const source = context.createOscillator();
    source.type = type;
    source.detune.value = cents;
    run(source.frequency, pitch, from, length, jumps);
    return source;
  }

  /**
   * Shapes a source and sends it out. It is at its loudest `attack` seconds after `at`,
   * stays so for `hold` and has died away after `length`. A `slow` one comes and goes
   * evenly, like the wind. `filters` are `[type, pitch or pitches, sharpness]`, `tremble` is
   * `[times a second, how much, wave]`, `pan` goes from -1 (left) to 1 and `wet` is how much
   * of it the hall answers.
   */
  function send(source, options) {
    const { at = 0, length, level, attack = 0.004, hold = 0, slow = false } = options;
    const { filters = [], tremble, pan = 0, wet = 0.25 } = options;
    const from = zero + at;
    let last = source;
    const then = (node) => {
      last.connect(node);
      last = node;
    };

    for (const [type, pitch, sharpness = 0.7] of filters) {
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.Q.value = sharpness;
      run(filter.frequency, pitch, from, length);
      then(filter);
    }
    if (tremble) {
      const [rate, amount, wave = 'sine'] = tremble;
      const gate = context.createGain();
      gate.gain.value = 1 - amount / 2;
      const depth = context.createGain();
      depth.gain.value = amount / 2;
      const pulse = oscillator(wave, rate, from, length);
      pulse.connect(depth).connect(gate.gain);
      pulse.start(from);
      pulse.stop(from + length);
      then(gate);
    }
    const shape = context.createGain();
    shape.gain.setValueAtTime(SILENT, from);
    if (slow) shape.gain.linearRampToValueAtTime(level, from + attack);
    else shape.gain.exponentialRampToValueAtTime(level, from + attack);
    if (hold) shape.gain.setValueAtTime(level, from + attack + hold);
    if (slow) shape.gain.linearRampToValueAtTime(0, from + length);
    else shape.gain.exponentialRampToValueAtTime(SILENT, from + length);
    then(shape);
    if (pan && context.createStereoPanner) {
      const side = context.createStereoPanner();
      const [start, end = start] = listOf(pan);
      side.pan.setValueAtTime(start, from);
      side.pan.linearRampToValueAtTime(end, from + length);
      then(side);
    }
    last.connect(near);
    if (wet) {
      const share = context.createGain();
      share.gain.value = wet;
      last.connect(share).connect(far);
    }
    source.start(from);
    source.stop(from + length + 0.02);
  }

  function loop(buffer) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    // Never the same stretch of it twice.
    const start = Math.random() * buffer.duration;
    return {
      connect: (node) => source.connect(node),
      start: (time) => source.start(time, start),
      stop: (time) => source.stop(time),
    };
  }

  const kit = {
    /**
     * A sound with a pitch. It moves through its pitches in `glide` seconds, or `jumps`
     * from one to the next. With `spread` there are three of it, slightly out of tune, like
     * a section of players.
     */
    tone({ type = 'sine', pitch, glide, jumps, spread = 0, ...options }) {
      const from = zero + (options.at || 0);
      const cents = spread ? [-spread, 0, spread] : [0];
      const voices = cents.map((by) =>
        oscillator(type, pitch, from, glide || options.length, { cents: by, jumps }),
      );
      send(voices.length > 1 ? together(voices) : voices[0], options);
    },
    /** One without: wind and sparks. */
    noise: (options) => send(loop(hiss), options),
    /** The same, but deep: thunder and fire. */
    rumble: (options) => send(loop(rumble), options),
    /** Something that is struck and rings: a glass bell, or a gong with another `ratio`. */
    bell({ pitch, ratio = 3.5, bright = 1.6, ...options }) {
      const from = zero + (options.at || 0);
      const { length } = options;
      const body = oscillator('sine', pitch, from, length);
      const strike = oscillator('sine', pitch * ratio, from, length);
      const depth = context.createGain();
      run(depth.gain, [pitch * ratio * bright, pitch * 0.02], from, length * 0.7);
      strike.connect(depth).connect(body.frequency);
      strike.start(from);
      strike.stop(from + length);
      send(body, options);
    },
    /** Sparks that spit and crackle. */
    sparks: (options) => send(loop(sparks), options),
    /** An audience that claps. */
    claps(options) {
      callAudience();
      send(loop(claps), options);
    },
  };

  function callAudience() {
    claps ||= knocksOf(context, 3, {
      every: 0.0083,
      size: 0.018,
      ring: 0.94,
      pitches: [750, 2250],
    });
  }

  return {
    context,
    /** An audience takes a moment to come, so call it before it has to clap. */
    callAudience,
    /** How loud all of it is, from 0 to 1. */
    setVolume(level) {
      volume.gain.value = VOLUME * level;
    },
    /** Fades out all that can be heard now. */
    hush() {
      shared.forEach(fade);
      shared = linesTo([limiter, hall]);
    },
    /** Plays `recipe(kit, …details)` now. Returns what fades it out early. */
    play(recipe, ...details) {
      zero = context.currentTime + 0.01;
      const lines = linesTo(shared);
      [near, far] = lines;
      recipe(kit, ...details);
      return () => lines.forEach(fade);
    },
  };
}
