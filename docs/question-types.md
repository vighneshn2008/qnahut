# Question types

Everything a question can be in QNAHUT: the ready-made games, how a question of your own
works, every command it can use, and examples to copy.

- [Ready-made games](#ready-made-games)
- [Your first question](#your-first-question)
- [How it works](#how-it-works)
- [Your own settings](#your-own-settings)
- [Attributes](#attributes)
- [Setup options](#setup-options)
- [Values you can read](#values-you-can-read)
- [Following changes](#following-changes)
- [Commands](#commands)
- [Buttons only you can see](#buttons-only-you-can-see)
- [Colours, fonts and sizes](#colours-fonts-and-sizes)
- [Pictures, video and sound](#pictures-video-and-sound)
- [Limits](#limits)
- [Before the quiz](#before-the-quiz)
- [Examples: video and sound](#examples-video-and-sound)
- [Examples: pictures](#examples-pictures)
- [Examples: words](#examples-words)
- [Examples: party games](#examples-party-games)

## Ready-made games

No code needed. Choose one under **Type** and fill in the boxes. The rest of this page
shows how questions like these are made.

| Game             | What happens                                                                |
| ---------------- | --------------------------------------------------------------------------- |
| Connect          | Pictures or words appear one by one. Teams guess what links them.           |
| Who am I?        | Clues about a person, place or thing, from hard to easy.                    |
| Blurred picture  | A picture gets clearer in five looks. Early guesses are worth more.         |
| Guess the sound  | A clip plays on the big screen: 3 seconds, then 7, then 15, then all of it. |
| Put in order     | The items are shown mixed up. Show answer slides them into place.           |
| Rapid fire       | One team against the clock. Add one of these for each team.                 |
| Question grid    | Teams pick a topic and a number. Bigger numbers are harder.                 |
| Multiple choice  | A, B, C, D. Show answer turns the right one green.                          |
| Crossword        | Write words and clues. The puzzle builds itself.                            |
| Unscramble       | Mixed-up letters hop into place. Early answers are worth more.              |
| Match the pairs  | Which number goes with which letter?                                        |
| Zoom out         | It starts far too close, and moves back a little at a time.                 |
| Behind the tiles | Twelve tiles hide a picture and leave one by one.                           |
| Guess the shadow | Only its shape, until you show the answer.                                  |
| Memory test      | Look at everything on the table. Then it is gone, and you ask.              |
| Stop the film    | A film stops just in time. Show answer plays the rest.                      |
| Top answers      | What did most people say? Turn the answers over as teams find them.         |
| Closest number   | Every team types a number. Show answer puts the closest first.              |
| Spin the wheel   | Who goes next? Which topic? The wheel decides, and can ask a question.      |
| Pick a box       | Points or a nasty surprise? Teams pick a number to find out.                |

On the wheel, press **Add question** below a topic. When the wheel stops there, that
question comes up by itself, the clock starts and teams can buzz. The next time it stops
there, the topic's next question comes. **Done, back to the wheel** takes you back.

Every question can leave things out of the big screen, a ready-made one or your own. Look
for **Show on the big screen** below its other settings:

| Switch      | What goes when you turn it off                                                         |
| ----------- | -------------------------------------------------------------------------------------- |
| Team tables | The teams. The question fills the whole screen, and a team that buzzes still comes up. |
| Scores      | The points on the tables                                                               |
| Timer       | The clock. It still runs, and you see it on your desk.                                 |

## Your first question

A question of your own is a small web page. This one gives three hints, and each hint is
worth less than the one before.

1. Add a question and set **Type** to **Your own HTML**.
2. Paste this into **HTML content**:

   ```html try
   <h2>Which animal is this?</h2>

   <p data-step="1" data-points="30">It sleeps standing up</p>
   <p data-step="2" data-points="20">It has a very long neck</p>
   <p data-step="3" data-points="10">It is the tallest animal alive</p>

   <h1 data-answer>Giraffe</h1>
   ```

3. Write `Giraffe` in the **Answer** box too. That puts **Show answer** on your desk.

You now have a **Next hint** button. Every hint clears the buzzers and restarts the clock,
and **Right** always gives what the question is worth at that moment.

## How it works

The same page runs in three places: on your desk, on the phone remote and on the big
screen. The desk and the remote are in charge. The big screen only follows.

1. **`setup` runs once.** It says how many steps there are, what each is worth, and whether
   teams can buzz.
2. **You press a button.** Next hint, Show answer, or a button of your own.
3. **QNAHUT saves the change** and tells every copy of the page.
4. **`onChange` runs in every copy** and draws the question again.

So write the page as a drawing of how things stand now. Read the step and the state inside
`onChange`, and don't count for yourself: a copy that opens late would count wrong.

This one uncovers a city letter by letter:

```html try
<h2>Name the city</h2>
<h1 id="word"></h1>

<script>
  const word = 'LISBON';

  qnahut.setup({
    steps: word.length,
    stepName: 'Letter',
    points: [30, 25, 20, 15, 10, 5],
    freshStart: true,
    showsAnswer: true,
  });

  qnahut.onChange(({ step, revealed }) => {
    document.getElementById('word').textContent = [...word]
      .map((letter, i) => (revealed || i < step ? letter : '_'))
      .join(' ');
  });
</script>
```

There are two kinds of HTML question:

| Kind   | When                                                        | What it can do                                                        |
| ------ | ----------------------------------------------------------- | --------------------------------------------------------------------- |
| Live   | It uses `qnahut`, `data-step`, `data-answer` or `data-host` | Steps, points, scores and the clock. It runs sealed off from the app. |
| Simple | It uses none of them                                        | Shows anything, such as a YouTube video, but can't change the quiz.   |

## Your own settings

Numbers, texts and lists that change from one question to the next don't have to be in the
code. Add them under **Settings for your code**, right above the answer, and read them as
`qnahut.data`. Then you can copy the question and only fill in other values.

| Kind      | What you fill in | What your script gets                                    |
| --------- | ---------------- | -------------------------------------------------------- |
| Number    | `5`              | `5`                                                      |
| Text      | `Lisbon`         | `'Lisbon'`                                               |
| List      | One on each line | `['Red', 'Blue']`, or `[10, 20]` if all of it is numbers |
| Yes or no | A tick           | `true` or `false`                                        |

Add as many as you like. A name has letters and numbers and no spaces. When your code uses
one that isn't there yet, QNAHUT offers a button to add it.

This one flashes a word from the list, as many times as `times` says. The values after `=`
are used until you add the settings:

```html try
<h2>Which words did you see?</h2>
<h1 id="word"></h1>
<div data-host id="controls"></div>

<script>
  const { times = 4, words = ['Kite', 'Lemon', 'Tiger'] } = qnahut.data;

  const start = document.createElement('button');
  start.textContent = 'Start';
  start.onclick = () => qnahut.setState({ round: (qnahut.state.round || 0) + 1 });
  document.getElementById('controls').append(start);

  let seen = 0;
  let timer;
  qnahut.onChange(({ state }) => {
    if ((state.round || 0) === seen) return;
    seen = state.round;
    clearInterval(timer);
    let shown = 0;
    timer = setInterval(() => {
      const isOver = shown === times;
      document.getElementById('word').textContent = isOver ? '?' : words[shown % words.length];
      if (isOver) clearInterval(timer);
      shown += 1;
    }, 700);
  });
</script>
```

## Attributes

Put these on any element. They need no script.

| Attribute     | Value           | What it does                                                                                                                 |
| ------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `data-step`   | A number from 1 | Hidden until that step, then it stays. The highest number is how many steps there are.                                       |
| `data-points` | A number        | Goes with `data-step`. The question is worth this from that step on. Without it, a step is worth the same as the one before. |
| `data-answer` | None            | Hidden until you press Show answer.                                                                                          |
| `data-host`   | None            | Shown only on the desk and the remote, never on the big screen.                                                              |

With `data-step` or `data-answer`, every new step also clears the buzzers and restarts the
clock.

## Setup options

`qnahut.setup({ … })` tells the quiz how this question works. Call it once, at the start.
Every option can be left out.

| Option        | Value               | If you leave it out       | What it does                                                             |
| ------------- | ------------------- | ------------------------- | ------------------------------------------------------------------------ |
| `steps`       | 1 to 60             | 1                         | How many steps there are. More than one puts a Next button on your desk. |
| `stepName`    | Up to 30 letters    | `'hint'`                  | The word on that button. `'Clue'` gives **Next clue**.                   |
| `points`      | A number, or a list | The question's own points | What **Right** gives. A list has one number for each step.               |
| `wrong`       | A number            | The question's own points | What **Wrong** gives, such as `-5`.                                      |
| `freshStart`  | `true` or `false`   | `false`                   | Each new step clears the buzzers and restarts the clock.                 |
| `holdClock`   | `true` or `false`   | `false`                   | The clock waits until someone starts it.                                 |
| `buzzers`     | `true` or `false`   | `true`                    | `false` turns buzzing off, and phones say "Watch the big screen".        |
| `showsAnswer` | `true` or `false`   | `false`                   | Your page draws the answer itself, so the plain answer board stays away. |
| `keep`        | `true` or `false`   | `false`                   | Remembers where you were if you leave this question and come back.       |

## Values you can read

Read them as `qnahut.step`, or take them from what `onChange` hands you.

| Name       | Type          | What it is                                                                                 |
| ---------- | ------------- | ------------------------------------------------------------------------------------------ |
| `step`     | Number        | The current step, from 1.                                                                  |
| `steps`    | Number        | How many steps there are.                                                                  |
| `revealed` | True or false | `true` while the answer is shown.                                                          |
| `state`    | Object        | Whatever you saved with `setState`. Empty at first.                                        |
| `points`   | Object        | What an answer is worth now: `{ right, wrong }`.                                           |
| `teams`    | List          | Every team: `{ id, name, score, kind }`. `kind` is `'team'` or `'solo'`.                   |
| `buzzes`   | List          | Who buzzed, first to last: `{ teamId, name, after }`. `after` is seconds behind the first. |
| `answers`  | Object        | What teams typed, by team id: `answers[team.id]`.                                          |
| `seconds`  | Number        | Seconds left on the clock.                                                                 |
| `running`  | True or false | `true` while the clock runs.                                                               |
| `question` | Object        | What you wrote in the form: `{ id, text, answer, points, wrong }`.                         |
| `data`     | Object        | Your own settings, by name: `data.times`. See [Your own settings](#your-own-settings).     |
| `isHost`   | True or false | `true` on the desk and the remote, `false` on the big screen.                              |

The big screen can read `question.answer` too, so don't print it until `revealed` is `true`.

## Following changes

| Call                  | When your function runs                                             |
| --------------------- | ------------------------------------------------------------------- |
| `qnahut.onChange(fn)` | At once, then after every change except the clock. Draw in here.    |
| `qnahut.onTick(fn)`   | At once, then every time the clock changes. Use it for a countdown. |

Both hand your function every value above:

```js
qnahut.onChange(({ step, teams, state }) => {
  // draw the question
});
```

## Commands

They do nothing on the big screen, so you never have to check where the page is running.

| Command                        | Parameters                  | What it does                                                                           |
| ------------------------------ | --------------------------- | -------------------------------------------------------------------------------------- |
| `setState({ … })`              | The values to save          | Saves them and shows them on every screen. Values you don't name stay as they were.    |
| `addScore(teamId, points)`     | A team's `id`, and a number | Adds points. A minus number takes them away. **Undo** on the desk works for these too. |
| `setPoints(right, wrong)`      | Two numbers                 | Changes what **Right** and **Wrong** give from now on.                                 |
| `next()` and `back()`          | None                        | Moves one step.                                                                        |
| `showAnswer()`, `hideAnswer()` | None                        | The same as the button on the desk.                                                    |
| `clearBuzzes()`                | None                        | Lets everyone buzz again.                                                              |
| `startTimer(seconds)`          | A number, or nothing        | Starts the clock from there. Without a number it carries on.                           |
| `pauseTimer()`, `resetTimer()` | None                        | Pauses the clock, or puts it back to full.                                             |

Write `qnahut.` in front of each one.

## Buttons only you can see

Anything inside `data-host` stays off the big screen. This one gives a bonus to any team:

```html try
<h1>Bonus round</h1>
<h2 id="last"></h2>

<div data-host id="buttons"></div>

<script>
  qnahut.setup({ buzzers: false, holdClock: true, showsAnswer: true });

  qnahut.teams.forEach((team) => {
    const button = document.createElement('button');
    button.textContent = `+5 ${team.name}`;
    button.onclick = () => {
      qnahut.addScore(team.id, 5);
      qnahut.setState({ last: team.name });
    };
    document.getElementById('buttons').append(button);
  });

  qnahut.onChange(({ state }) => {
    document.getElementById('last').textContent = state.last ? `Well done, ${state.last}!` : '';
  });
</script>
```

| Class on a button | Look                             |
| ----------------- | -------------------------------- |
| `main`            | The main colour. Use it for one. |
| `right`           | Green                            |
| `wrong`           | The buzzer colour                |
| None              | Quiet                            |

## Colours, fonts and sizes

Headings, text and buttons already match the quiz. For anything else, use the theme's
values, and your question still fits after a theme change.

| Name             | Use it for                                      |
| ---------------- | ----------------------------------------------- |
| `--accent`       | The main colour                                 |
| `--success`      | A right answer                                  |
| `--danger`       | A wrong answer, or the buzzer colour            |
| `--text`         | Words                                           |
| `--muted`        | Quieter words                                   |
| `--raised`       | Cards and buttons                               |
| `--panel`        | The board itself                                |
| `--void`         | The darkest background, and words on `--accent` |
| `--font-display` | Headings                                        |
| `--font-body`    | Everything else                                 |

```html
<div style="background: var(--raised); color: var(--accent); border-radius: 1rem">
  Worth double tonight
</div>
```

Give sizes in `rem`. They grow with the board, so one page fits a laptop and a hall
projector. The board is about 47 `rem` wide.

These names work in live questions. In a simple one, headings and text match by themselves.

## Pictures, video and sound

Use a web link, such as `<img src="https://…">`. Links need the internet on the night. To
play without it, turn a picture or a short sound into a `data:` link with any "file to
Base64" tool, and use that as the `src`.

Sound may only start after someone has clicked once on the big screen, because browsers
wait for that.

## Limits

- **It is sealed off.** A live question can't read the quiz, the password or anything else
  in the app. It can only ask for what is on this page.
- **YouTube and Vimeo** don't play inside a live question. Use a simple one, as in the
  [YouTube example](#youtube-video).
- **`state` holds about 20,000 characters.** Don't put pictures in it.
- **Up to 60 steps.**

## Before the quiz

- **Play it once.** Step through the question and look at the big screen, not only at your
  desk.
- **Decide what a wrong answer does.** Under **After a wrong answer** the question can end,
  open to the other teams, or go to the next team, for fewer points if you like.
- **Share it.** Your question is saved inside the quiz file, so anyone who opens the file
  has it too. Only open quizzes from people you trust, because a question's page can add
  points.

## Examples: video and sound

Copy one, change the values in its table, and write the answer in the **Answer** box too.

### YouTube video

Plays one part of a video, on the big screen only.

| Change  | What it is                      |
| ------- | ------------------------------- |
| `video` | The part of the link after `v=` |
| `start` | Where it starts, in seconds     |
| `end`   | Where it stops, in seconds      |

```html
<h2>What is this animal called?</h2>
<div>The video is on the big screen.</div>

<script>
  {
    const video = 'aqz-KE-bpKQ';
    const start = 30;
    const end = 50;

    const box = document.currentScript.previousElementSibling;
    if (box.closest('.show')) {
      box.innerHTML = `<iframe
        src="https://www.youtube-nocookie.com/embed/${video}?autoplay=1&rel=0&start=${start}&end=${end}"
        style="width: 54vh; max-width: 100%; aspect-ratio: 16 / 9; border: 0"
        allow="autoplay; encrypted-media; fullscreen"
        referrerpolicy="strict-origin-when-cross-origin"
      ></iframe>`;
    }
  }
</script>
```

Good to know:

- It needs the internet on the night.
- YouTube shows the title of the video for a moment, so pick one that doesn't give the
  answer away.
- Some owners don't let their videos play outside YouTube. Try yours before the quiz.
- Leave `qnahut` and `data-` attributes out of this one. They put a question in a sealed
  frame, and YouTube doesn't play inside it.

### Vimeo video

| Change  | What it is                        |
| ------- | --------------------------------- |
| `video` | The number at the end of the link |

```html
<h2>Who is about to wake up?</h2>
<div>The video is on the big screen.</div>

<script>
  {
    const video = '1084537';

    const box = document.currentScript.previousElementSibling;
    if (box.closest('.show')) {
      box.innerHTML = `<iframe
        src="https://player.vimeo.com/video/${video}?autoplay=1&title=0&byline=0"
        style="width: 54vh; max-width: 100%; aspect-ratio: 16 / 9; border: 0"
        allow="autoplay; fullscreen"
        referrerpolicy="strict-origin-when-cross-origin"
      ></iframe>`;
    }
  }
</script>
```

Vimeo can need up to 15 seconds to start, so open it once before the quiz.

### Video that stops before the answer

The film stops just in time. **Show answer** plays the rest.

| Change   | What it is                                                    |
| -------- | ------------------------------------------------------------- |
| `src`    | A link to a video file, such as `.mp4` or `.webm`             |
| `stopAt` | Where it stops, in seconds. A part of a second is fine: `2.5` |

```html try
<h2>Which ball gets there first?</h2>
<video
  id="film"
  src="https://vighneshn2008.github.io/qnahut/examples/race.webm"
  muted
  playsinline
></video>
<h1 data-answer>The green one</h1>

<script>
  const stopAt = 2.5; // seconds
  const film = document.getElementById('film');

  if (!qnahut.isHost) film.play();
  film.ontimeupdate = () => {
    if (!qnahut.revealed && film.currentTime >= stopAt) film.pause();
  };

  qnahut.onChange(({ revealed, isHost }) => {
    if (revealed && !isHost) film.play();
  });
</script>
```

Take out `muted` if the film has sound.

### Sound you start yourself

**Play** and **Stop** are on your desk. The sound comes from the big screen, and you can
play it as often as the teams beg for it.

| Change           | What it is                                       |
| ---------------- | ------------------------------------------------ |
| `new Audio('…')` | A link to a sound file, such as `.mp3` or `.wav` |

```html try
<h2>What is this tune?</h2>
<h1 id="note">♪</h1>
<h1 data-answer>Twinkle, Twinkle, Little Star</h1>

<div data-host>
  <button class="main" id="play">Play</button>
  <button id="stop">Stop</button>
</div>

<script>
  const sound = new Audio('https://vighneshn2008.github.io/qnahut/examples/tune.wav');
  let heard = 0;

  document.getElementById('play').onclick = () =>
    qnahut.setState({ playing: true, plays: (qnahut.state.plays || 0) + 1 });
  document.getElementById('stop').onclick = () => qnahut.setState({ playing: false });

  qnahut.onChange(({ state, isHost }) => {
    document.getElementById('note').textContent = state.playing ? '♪ ♫ ♪' : '♪';
    if (isHost) return;
    if (!state.playing) sound.pause();
    else if (state.plays !== heard) {
      heard = state.plays;
      sound.currentTime = 0;
      sound.play();
    }
  });
</script>
```

If you hear nothing, click once on the big screen. Browsers wait for that before they
play sound.

## Examples: pictures

### Zoom out

It starts far too close. Every step moves back a little, and the points fall.

| Change   | What it is                                               |
| -------- | -------------------------------------------------------- |
| `src`    | The picture                                              |
| `spot`   | The place it zooms in on, from the left and from the top |
| `zoom`   | How close each step is. `1` is the whole picture         |
| `points` | What each step is worth, one number for each zoom        |

```html try
<h2>What is this?</h2>
<div class="window">
  <img id="picture" src="https://vighneshn2008.github.io/qnahut/examples/charminar.jpg" />
</div>
<h2 data-answer>Charminar, Hyderabad</h2>

<style>
  .window {
    width: 18rem;
    height: 12rem;
    margin: 0 auto 1rem;
    overflow: hidden;
    border-radius: 1rem;
  }
  .window img {
    width: 100%;
    height: 100%;
    max-height: none;
    object-fit: cover;
    transition: transform 0.9s;
  }
</style>

<script>
  const spot = '36% 28%';
  const zoom = [14, 8, 5, 2.5, 1];

  qnahut.setup({
    steps: zoom.length,
    stepName: 'Look',
    points: [50, 40, 30, 20, 10],
    freshStart: true,
  });

  qnahut.onChange(({ step, revealed }) => {
    const picture = document.getElementById('picture');
    picture.style.transformOrigin = spot;
    picture.style.transform = `scale(${revealed ? 1 : zoom[step - 1]})`;
  });
</script>
```

### Behind the tiles

A picture hides behind twelve tiles. Each step takes one away.

| Change     | What it is                                                   |
| ---------- | ------------------------------------------------------------ |
| `url('…')` | The picture                                                  |
| `order`    | Which tile goes at each step, counted from 0 at the top left |
| `points`   | What each step is worth                                      |

```html try
<h2>Which building is behind here?</h2>
<div class="board" id="board"></div>
<h2 data-answer>The Taj Mahal</h2>

<style>
  .board {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    width: 19rem;
    height: 12rem;
    margin: 0 auto 1rem;
    overflow: hidden;
    border-radius: 1rem;
    background: url('https://vighneshn2008.github.io/qnahut/examples/taj-mahal.jpg') center / cover;
  }
  .board i {
    display: grid;
    place-items: center;
    border: 1px solid var(--void);
    background: var(--raised);
    color: var(--muted);
    font: 700 1.4rem var(--font-display);
    transition:
      opacity 0.6s,
      transform 0.6s;
  }
  .board i.gone {
    opacity: 0;
    transform: scale(0.4) rotate(20deg);
  }
</style>

<script>
  const order = [0, 11, 3, 8, 7, 4, 1, 10, 2, 9, 5, 6];
  const board = document.getElementById('board');
  board.innerHTML = order.map((_, i) => `<i>${i + 1}</i>`).join('');

  qnahut.setup({
    steps: order.length,
    stepName: 'Tile',
    points: [60, 55, 50, 45, 40, 35, 30, 25, 20, 15, 10, 5],
    freshStart: true,
  });

  qnahut.onChange(({ step, revealed }) => {
    [...board.children].forEach((tile, i) => {
      tile.className = revealed || order.indexOf(i) < step ? 'gone' : '';
    });
  });
</script>
```

### Guess the shadow

Black until you show the answer. This one uses an emoji. A picture works too if its
background is see-through, such as a `.png` cut-out: put an `<img>` in place of the emoji.

| Change | What it is                                             |
| ------ | ------------------------------------------------------ |
| `🦘`   | The emoji, or an `<img>` with a see-through background |

```html try
<h2>Whose shadow is this?</h2>
<div id="shape">🦘</div>
<h2 data-answer>A kangaroo</h2>

<style>
  #shape {
    width: 13rem;
    margin: 0 auto 1rem;
    border-radius: 1rem;
    background: var(--accent);
    font-size: 9rem;
    line-height: 1.3;
  }
</style>

<script>
  qnahut.onChange(({ revealed }) => {
    document.getElementById('shape').style.color = revealed ? '' : 'transparent';
    document.getElementById('shape').style.textShadow = revealed ? 'none' : '0 0 0 #000';
  });
</script>
```

### Memory test

Everyone looks at the table. Press **Next part** and it is gone, and the question appears.

| Change     | What it is                            |
| ---------- | ------------------------------------- |
| `things`   | What is on the table, in rows of five |
| `question` | What you ask once it is gone          |

```html try
<h2 id="title"></h2>
<div class="table" id="table"></div>
<h2 data-answer>The scissors</h2>

<style>
  .table {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 0.6rem;
    width: 22rem;
    margin: 0 auto 1rem;
    font-size: 3rem;
  }
  .table span {
    padding: 0.2rem;
    border-radius: 0.8rem;
    background: var(--raised);
  }
</style>

<script>
  const things = ['🔑', '🍋', '📷', '🧦', '✂️', '🕯️', '🥕', '⏰', '🎲', '🧲'];
  const question = 'What was between the sock and the candle?';

  qnahut.setup({ steps: 2, stepName: 'Part', freshStart: true });

  qnahut.onChange(({ step, revealed }) => {
    const showsThings = step === 1 || revealed;
    document.getElementById('title').textContent =
      step === 1 && !revealed ? 'Remember all of this' : question;
    document.getElementById('table').innerHTML = things
      .map((thing) => `<span>${showsThings ? thing : '?'}</span>`)
      .join('');
  });
</script>
```

The clock starts again when you press **Next part**, so nobody loses time by looking.

The two photos are shared under [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/):
[Charminar](https://www.flickr.com/photos/72029179@N00/3305853097) by abhinaba and
[Taj Mahal](https://www.flickr.com/photos/39136124@N00/2154749801) by Paul and Jill.

## Examples: words

### Crossword

Your desk has a button for every word. Press it once to light up its squares and read out
the clue, and press it again to write the word in. The numbers work themselves out.

Rows and columns start at 0. Where two words cross, they must share a letter.

| Change  | What it is                                                                  |
| ------- | --------------------------------------------------------------------------- |
| `words` | One line for each word: row, column, `across` or `down`, the word, its clue |

```html try
<div class="puzzle">
  <div id="grid"></div>
  <div id="clues"></div>
</div>
<div data-host id="words"></div>

<style>
  .puzzle {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2rem;
  }
  #grid {
    display: grid;
    gap: 0.12rem;
  }
  #grid i {
    position: relative;
    width: 2.1rem;
    height: 2.1rem;
    font: 700 1.2rem/2.2rem var(--font-body);
    text-align: center;
  }
  #grid .square {
    border-radius: 0.25rem;
    background: var(--text);
    color: var(--void);
  }
  #grid .now {
    background: var(--accent);
  }
  #grid small {
    position: absolute;
    top: 0.1rem;
    left: 0.2rem;
    font-size: 0.55rem;
    line-height: 1;
  }
  #clues {
    width: 17rem;
    text-align: left;
  }
  #clues p {
    margin: 0 0 0.5rem;
    color: var(--muted);
    font-size: 1.05rem;
  }
  #clues .now {
    color: var(--accent);
  }
  #clues .done {
    text-decoration: line-through;
  }
</style>

<script>
  const words = [
    [0, 0, 'across', 'SUN', 'Our nearest star'],
    [0, 0, 'down', 'SATURN', 'The planet with the brightest rings'],
    [0, 2, 'down', 'NEPTUNE', 'The planet farthest from the first answer'],
    [2, 0, 'across', 'TAPE', 'It is sticky and comes on a roll'],
    [6, 2, 'across', 'EARTH', 'You are standing on it'],
  ];

  qnahut.setup({ holdClock: true, showsAnswer: true });

  // Every square of every word: its letter, and the words that use it.
  const squares = {};
  words.forEach(([row, column, way, word], n) => {
    [...word].forEach((letter, i) => {
      const at = way === 'down' ? [row + i, column] : [row, column + i];
      squares[at] = squares[at] || { letter, words: [] };
      squares[at].words.push(n);
    });
  });
  const starts = [...new Set(words.map(([row, column]) => row * 100 + column))].sort(
    (a, b) => a - b,
  );
  const numberAt = (row, column) => starts.indexOf(row * 100 + column) + 1;
  const places = Object.keys(squares).map((at) => at.split(',').map(Number));
  const height = Math.max(...places.map(([row]) => row)) + 1;
  const width = Math.max(...places.map(([, column]) => column)) + 1;

  words.forEach(([row, column, way, word], n) => {
    const button = document.createElement('button');
    button.textContent = `${numberAt(row, column)} ${way}: ${word}`;
    button.onclick = () => {
      const { now, done = [] } = qnahut.state;
      if (now === n) qnahut.setState({ now: null, done: [...done, n] });
      else qnahut.setState({ now: n, done: done.filter((other) => other !== n) });
    };
    document.getElementById('words').append(button);
  });

  qnahut.onChange(({ state, revealed }) => {
    const { now, done = [] } = state;
    let html = '';
    for (let row = 0; row < height; row += 1) {
      for (let column = 0; column < width; column += 1) {
        const square = squares[[row, column]];
        if (square) {
          const isKnown = revealed || square.words.some((n) => done.includes(n));
          const isNow = square.words.includes(now);
          html += `<i class="square ${isNow ? 'now' : ''}">
            <small>${numberAt(row, column) || ''}</small>${isKnown ? square.letter : ''}</i>`;
        } else html += '<i></i>';
      }
    }
    const grid = document.getElementById('grid');
    grid.style.gridTemplateColumns = `repeat(${width}, auto)`;
    grid.innerHTML = html;
    document.getElementById('clues').innerHTML = words
      .map(([row, column, way, word, clue], n) => {
        const look = n === now ? 'now' : done.includes(n) ? 'done' : '';
        return `<p class="${look}"><b>${numberAt(row, column)} ${way}</b> ${clue} (${word.length})</p>`;
      })
      .join('');
  });
</script>
```

Give points with **Right** and **Wrong** as usual. Clear the buzzers between words with
**Clear** on your desk.

### Multiple choice

**Show answer** turns the right choice green and lets the others fade.

| Change    | What it is                      |
| --------- | ------------------------------- |
| `choices` | Up to six choices               |
| `right`   | The right one, spelled the same |

```html try
<h2>Which planet spins on its side?</h2>
<ol id="choices"></ol>

<style>
  #choices {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.8rem;
    width: min(32rem, 100%);
    margin: 1rem auto;
    padding: 0;
    list-style: none;
  }
  #choices li {
    padding: 0.9rem 1.2rem;
    border-radius: 0.8rem;
    background: var(--raised);
    text-align: left;
    transition: 0.5s;
  }
  #choices b {
    margin-right: 0.7rem;
    color: var(--accent);
  }
  #choices .right,
  #choices .right b {
    background: var(--success);
    color: var(--void);
  }
  #choices .out {
    opacity: 0.3;
  }
</style>

<script>
  const choices = ['Mars', 'Uranus', 'Venus', 'Jupiter'];
  const right = 'Uranus';

  qnahut.setup({ showsAnswer: true });

  qnahut.onChange(({ revealed }) => {
    document.getElementById('choices').innerHTML = choices
      .map((choice, i) => {
        const look = revealed ? (choice === right ? 'right' : 'out') : '';
        return `<li class="${look}"><b>${'ABCDEF'[i]}</b>${choice}</li>`;
      })
      .join('');
  });
</script>
```

To let every team answer, set **Teams answer by** to **Typing on their phone** and allow
more than one team to answer. They only have to send a letter.

### Emoji puzzle

No script at all. Each hint makes it easier and worth less.

| Change        | What it is                                   |
| ------------- | -------------------------------------------- |
| `data-points` | What the question is worth from that hint on |

```html try
<h2>Which film is this?</h2>

<h1 data-step="1" data-points="30">🦁 👑</h1>
<p data-step="2" data-points="20">It opens with a sunrise and a song</p>
<p data-step="3" data-points="10">Hakuna matata</p>

<h2 data-answer>The Lion King</h2>
```

### Unscramble the word

The letters hop into place, one more with every step.

| Change   | What it is                                                          |
| -------- | ------------------------------------------------------------------- |
| `word`   | The answer                                                          |
| `mixed`  | Exactly the same letters in another order                           |
| `points` | What each step is worth, for two steps fewer than there are letters |

```html try
<h2>Unscramble this capital city</h2>
<div id="letters"></div>

<style>
  #letters {
    display: flex;
    justify-content: center;
    gap: 0.5rem;
  }
  #letters span {
    width: 3.4rem;
    border-radius: 0.7rem;
    background: var(--raised);
    font: 700 2.2rem/3.8rem var(--font-display);
    transition: 0.4s;
  }
  #letters .right {
    background: var(--accent);
    color: var(--void);
  }
</style>

<script>
  const word = 'NAIROBI';
  const mixed = 'BIORNIA';

  qnahut.setup({
    steps: word.length - 2,
    stepName: 'Letter',
    points: [50, 40, 30, 20, 10],
    freshStart: true,
    showsAnswer: true,
  });

  qnahut.onChange(({ step, revealed }) => {
    const known = revealed ? word.length : step - 1;
    // The letters that are not in place yet, still in their mixed order.
    const left = [...mixed];
    [...word.slice(0, known)].forEach((letter) => left.splice(left.indexOf(letter), 1));
    document.getElementById('letters').innerHTML = [...word]
      .map((letter, i) =>
        i < known ? `<span class="right">${letter}</span>` : `<span>${left[i - known]}</span>`,
      )
      .join('');
  });
</script>
```

### Match the pairs

Teams say which number belongs to which letter. Each step joins one pair up.

| Change  | What it is                                            |
| ------- | ----------------------------------------------------- |
| `pairs` | The left side and the right side that belong together |
| `mixed` | The order the right side is shown in, counted from 0  |

```html try
<h2>Which country is each dish from?</h2>
<div id="pairs"></div>

<style>
  #pairs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem 3rem;
    width: min(32rem, 100%);
    margin: 0 auto;
  }
  #pairs span {
    padding: 0.6rem 1rem;
    border-radius: 0.8rem;
    background: var(--raised);
    font-size: 1.3rem;
    text-align: left;
    transition: 0.5s;
  }
  #pairs b {
    margin-right: 0.6rem;
    color: var(--accent);
  }
  #pairs .done,
  #pairs .done b {
    background: var(--success);
    color: var(--void);
  }
</style>

<script>
  const pairs = [
    ['Pierogi', 'Poland'],
    ['Kimchi', 'South Korea'],
    ['Paella', 'Spain'],
    ['Ceviche', 'Peru'],
  ];
  // The order the right side is shown in, counted from 0.
  const mixed = [2, 0, 3, 1];

  qnahut.setup({ steps: pairs.length + 1, stepName: 'Pair', showsAnswer: true });

  qnahut.onChange(({ step, revealed }) => {
    const known = revealed ? pairs.length : step - 1;
    document.getElementById('pairs').innerHTML = pairs
      .map(([left], i) => {
        const other = mixed[i];
        const letter = 'ABCDEF'[i];
        const partner = 'ABCDEF'[mixed.indexOf(i)];
        const isKnown = i < known;
        return `<span class="${isKnown ? 'done' : ''}"><b>${i + 1}</b>${left}${isKnown ? ` = ${partner}` : ''}</span>
          <span class="${other < known ? 'done' : ''}"><b>${letter}</b>${pairs[other][1]}</span>`;
      })
      .join('');
  });
</script>
```

## Examples: party games

The buttons in these are on your desk. The teams never see them.

### Top answers

You asked a hundred people, or made it up. Press an answer when somebody says it, and it
turns over on the big screen. **Right** then gives what that answer is worth.

| Change    | What it is                                 |
| --------- | ------------------------------------------ |
| `answers` | Each answer and its points, the best first |

```html try
<h2>Name something people take to the beach</h2>
<div id="board"></div>
<div data-host id="buttons"></div>

<style>
  #board {
    display: grid;
    gap: 0.5rem;
    width: min(30rem, 100%);
    margin: 0 auto;
  }
  #board p {
    display: flex;
    justify-content: space-between;
    margin: 0;
    padding: 0.5rem 1.2rem;
    border-radius: 0.7rem;
    background: var(--raised);
    font-weight: 700;
  }
  #board .open {
    background: var(--accent);
    color: var(--void);
  }
</style>

<script>
  const answers = [
    ['A towel', 40],
    ['Sun cream', 25],
    ['A book', 15],
    ['Something to eat', 10],
    ['A ball', 5],
  ];

  qnahut.setup({ showsAnswer: true, holdClock: true });

  answers.forEach(([answer, points], n) => {
    const button = document.createElement('button');
    button.textContent = `${answer} (${points})`;
    button.onclick = () => {
      const { open = [] } = qnahut.state;
      if (open.includes(n)) return;
      qnahut.setState({ open: [...open, n] });
      qnahut.setPoints(points, 0);
    };
    document.getElementById('buttons').append(button);
  });

  qnahut.onChange(({ state, revealed }) => {
    const { open = [] } = state;
    document.getElementById('board').innerHTML = answers
      .map(([answer, points], n) =>
        revealed || open.includes(n)
          ? `<p class="open"><span>${answer}</span><span>${points}</span></p>`
          : `<p><span>${n + 1}</span></p>`,
      )
      .join('');
  });
</script>
```

### Closest number

Every team types a number. **Show answer** lists them all, the closest first.

Set **Teams answer by** to **Typing on their phone** and allow more than one team to
answer.

| Change   | What it is       |
| -------- | ---------------- |
| `answer` | The right number |

```html try
<h2>How tall is the Eiffel Tower, in metres?</h2>
<h1 id="answer">?</h1>
<div id="guesses"></div>

<style>
  #answer {
    color: var(--accent);
  }
  #guesses p {
    display: flex;
    justify-content: space-between;
    width: min(24rem, 100%);
    margin: 0 auto 0.4rem;
    padding: 0.4rem 1.2rem;
    border-radius: 0.7rem;
    background: var(--raised);
  }
  #guesses p:first-child {
    background: var(--success);
    color: var(--void);
    font-weight: 700;
  }
</style>

<script>
  const answer = 330;

  qnahut.setup({ showsAnswer: true });

  qnahut.onChange(({ revealed, teams, answers }) => {
    document.getElementById('answer').textContent = revealed ? answer : '?';
    const list = document.getElementById('guesses');
    list.textContent = '';
    if (!revealed) return;
    teams
      .map(({ id, name }) => ({ name, guess: parseFloat(answers[id]) }))
      .filter(({ guess }) => !Number.isNaN(guess))
      .sort((a, b) => Math.abs(a.guess - answer) - Math.abs(b.guess - answer))
      .forEach(({ name, guess }) => {
        const line = document.createElement('p');
        line.append(name, ` ${guess}`);
        list.append(line);
      });
  });
</script>
```

### Wheel of names

Who goes next? Which topic? What is the forfeit? Press **Spin** and let the wheel decide.
It starts with the names of your teams. Write a list of your own to change that.

| Change  | What it is                                      |
| ------- | ----------------------------------------------- |
| `names` | What is on the wheel. It starts with your teams |

```html try
<div class="stand">
  <div id="wheel"></div>
</div>
<h2 id="winner"></h2>
<div data-host><button class="main" id="spin">Spin</button></div>

<style>
  .stand {
    position: relative;
    width: 14rem;
    margin: 0 auto 1rem;
  }
  .stand::after {
    content: '';
    position: absolute;
    top: -0.4rem;
    left: calc(50% - 0.7rem);
    border: 0.7rem solid transparent;
    border-top: 1.4rem solid var(--text);
  }
  #wheel {
    position: relative;
    aspect-ratio: 1;
    border-radius: 50%;
    transition: transform 4s cubic-bezier(0.1, 0.7, 0.1, 1);
  }
  #wheel span {
    position: absolute;
    inset: 0;
    padding-top: 1.1rem;
    font-weight: 700;
  }
  #winner {
    min-height: 1.2em;
  }
</style>

<script>
  const names = qnahut.teams.map((team) => team.name);
  // const names = ['Sing it', 'Mime it', 'Double points', 'Skip a turn'];

  const slice = 360 / names.length;
  const wheel = document.getElementById('wheel');
  // Two tones by turns. The last of an odd number gets one in between.
  const isLast = (i) => i % 2 === 0 && i === names.length - 1;
  const colours = names.map((_, i) => {
    if (isLast(i)) return 'color-mix(in srgb, var(--accent) 45%, var(--void))';
    return i % 2 ? 'var(--raised)' : 'var(--accent)';
  });
  wheel.style.background = `conic-gradient(${colours
    .map((colour, i) => `${colour} ${i * slice}deg ${(i + 1) * slice}deg`)
    .join(',')})`;
  names.forEach((name, i) => {
    const label = document.createElement('span');
    label.textContent = name;
    label.style.transform = `rotate(${(i + 0.5) * slice}deg)`;
    label.style.color = i % 2 || isLast(i) ? 'var(--text)' : 'var(--void)';
    wheel.append(label);
  });

  qnahut.setup({ buzzers: false, holdClock: true, showsAnswer: true });

  document.getElementById('spin').onclick = () =>
    qnahut.setState({
      spins: (qnahut.state.spins || 0) + 1,
      winner: Math.floor(Math.random() * names.length),
    });

  let shown = 0;
  let timer;
  qnahut.onChange(({ state }) => {
    if (!state.spins || state.spins === shown) return;
    shown = state.spins;
    const title = document.getElementById('winner');
    title.textContent = '';
    wheel.style.transform = `rotate(${shown * 1800 - (state.winner + 0.5) * slice}deg)`;
    clearTimeout(timer);
    timer = setTimeout(() => {
      title.textContent = `${names[state.winner]}!`;
    }, 4000);
  });
</script>
```

### Pick a box

A team picks a number, and you open that box. What is inside might be points, or a nasty
surprise. Give the points with the **Other** box beside the team.

| Change   | What it is                    |
| -------- | ----------------------------- |
| `inside` | What is in each box, in order |

```html try
<h2>Pick a box</h2>
<div id="boxes"></div>
<div data-host id="buttons"></div>

<style>
  #boxes {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.7rem;
    width: min(32rem, 100%);
    margin: 0 auto;
  }
  #boxes span {
    display: grid;
    place-items: center;
    height: 5rem;
    border-radius: 0.9rem;
    background: var(--raised);
    font: 700 1.8rem var(--font-display);
  }
  #boxes .open {
    background: var(--accent);
    color: var(--void);
    font-size: 1.2rem;
  }
</style>

<script>
  const inside = ['+10', '+20', '💣 -10', '+5', 'Sing!', '+50', '💣 -20', '+15'];

  qnahut.setup({ buzzers: false, holdClock: true, showsAnswer: true });

  inside.forEach((prize, n) => {
    const button = document.createElement('button');
    button.textContent = `${n + 1}: ${prize}`;
    button.onclick = () => {
      const { open = [] } = qnahut.state;
      const isOpen = open.includes(n);
      qnahut.setState({ open: isOpen ? open.filter((other) => other !== n) : [...open, n] });
    };
    document.getElementById('buttons').append(button);
  });

  qnahut.onChange(({ state, revealed }) => {
    const { open = [] } = state;
    document.getElementById('boxes').innerHTML = inside
      .map((prize, n) =>
        revealed || open.includes(n)
          ? `<span class="open">${prize}</span>`
          : `<span>${n + 1}</span>`,
      )
      .join('');
  });
</script>
```
