/**
 * Runs inside an HTML question's own frame and gives its scripts `qnahut`.
 * The guide is docs/question-types.md; keep the two in step.
 *
 * The frame is sandboxed: it cannot reach the quiz, only ask for things, and
 * only the copy on the quiz master's desk or remote is listened to.
 */
(() => {
  const boot = JSON.parse(document.getElementById('qnahut-boot').textContent);
  const isHost = boot.role === 'host';
  const changeListeners = [];
  const tickListeners = [];
  let { view } = boot;

  document.documentElement.dataset.role = boot.role;

  function ask(name, ...args) {
    // The big screen runs the same script, so it stays quiet instead of failing.
    // The question builder's preview only wants to know the steps and points.
    if (isHost || (boot.preview && name === 'setup'))
      window.parent.postMessage({ qnahut: name, args }, '*');
  }

  const qnahut = {
    isHost,
    data: boot.data || {},
    question: boot.question,
    get step() {
      return view.step;
    },
    get steps() {
      return view.steps;
    },
    get points() {
      return view.points;
    },
    get revealed() {
      return view.revealed;
    },
    get state() {
      return view.state;
    },
    get teams() {
      return view.teams;
    },
    get buzzes() {
      return view.buzzes;
    },
    get answers() {
      return view.answers;
    },
    get seconds() {
      return view.timer.seconds;
    },
    get running() {
      return view.timer.running;
    },

    /** Calls `listener` now, and again after every change except the clock. */
    onChange(listener) {
      changeListeners.push(listener);
      listener(qnahut);
    },
    /** Calls `listener` now, and again every time the clock moves. */
    onTick(listener) {
      tickListeners.push(listener);
      listener(qnahut);
    },

    setup: (options) => ask('setup', options),
    next: () => ask('step', 1),
    back: () => ask('step', -1),
    setPoints: (right, wrong) => ask('setup', { points: right, wrong }),
    addScore: (teamId, points, label) => ask('score', teamId, points, label),
    clearBuzzes: () => ask('clearBuzzes'),
    showAnswer: () => ask('answer', true),
    hideAnswer: () => ask('answer', false),
    startTimer: (seconds) => ask('startTimer', seconds),
    pauseTimer: () => ask('pauseTimer'),
    resetTimer: () => ask('resetTimer'),
    setState(patch) {
      if (!isHost) return;
      ask('state', patch);
      // Shown at once here; everyone else follows a moment later.
      view = { ...view, state: { ...view.state, ...patch } };
      announce();
    },
  };
  window.qnahut = qnahut;

  /* ---- data-step, data-answer: hints without any script ---- */

  function paint() {
    document.querySelectorAll('[data-step]').forEach((element) => {
      element.toggleAttribute('data-off', Number(element.dataset.step) > view.step);
    });
    document.querySelectorAll('[data-answer]').forEach((element) => {
      element.toggleAttribute('data-off', !view.revealed);
    });
  }

  function announce() {
    paint();
    changeListeners.forEach((listener) => listener(qnahut));
  }

  function setupFromMarkup() {
    const hints = [...document.querySelectorAll('[data-step]')];
    const answers = document.querySelector('[data-answer]');
    if (!hints.length && !answers) return;
    const steps = Math.max(1, ...hints.map((hint) => Number(hint.dataset.step) || 1));
    const options = { steps, freshStart: true, showsAnswer: Boolean(answers) };
    if (hints.some((hint) => hint.dataset.points)) {
      // A step without data-points is worth the same as the one before it.
      let worth = boot.question.points;
      options.points = Array.from({ length: steps }, (_, i) => {
        const hint = hints.find((h) => Number(h.dataset.step) === i + 1 && h.dataset.points);
        worth = hint ? Number(hint.dataset.points) : worth;
        return worth;
      });
    }
    qnahut.setup(options);
  }

  window.addEventListener('message', ({ source, data }) => {
    if (source !== window.parent || !data?.qnahut) return;
    if (data.qnahut === 'view') {
      const { timer: oldTimer, ...before } = view;
      const { timer, ...after } = data.view;
      view = data.view;
      if (JSON.stringify(before) !== JSON.stringify(after)) announce();
      if (JSON.stringify(oldTimer) !== JSON.stringify(timer)) {
        tickListeners.forEach((listener) => listener(qnahut));
      }
    } else if (data.qnahut === 'fonts') {
      data.fonts.forEach(({ family, buffer }) => {
        document.fonts.add(new FontFace(family, buffer, { weight: '100 900' }));
      });
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    setupFromMarkup();
    paint();
    window.parent.postMessage({ qnahut: 'ready' }, '*');
    if (boot.preview) return;

    if (isHost) {
      new ResizeObserver(() => ask('height', document.body.offsetHeight)).observe(document.body);
    }
    // Keys keep working for the desk, and the space bar only writes.
    document.addEventListener('click', (event) => event.target.closest('button')?.blur());
    ['keydown', 'keyup'].forEach((type) =>
      document.addEventListener(type, (event) => {
        if (event.key === ' ' && !event.target.closest('input, textarea, select'))
          event.preventDefault();
      }),
    );
    document.addEventListener('keydown', (event) => {
      if (event.key === ' ' || event.ctrlKey || event.metaKey || event.altKey || event.repeat)
        return;
      if (event.target.closest('input, textarea, select, button')) return;
      event.preventDefault();
      // The desk's keys work on the big screen too.
      window.parent.postMessage({ qnahut: 'key', args: [event.key] }, '*');
    });
  });
})();
