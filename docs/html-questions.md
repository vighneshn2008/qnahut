# HTML questions

An HTML question can look like anything you want, and it can also run the show:
reveal hints one at a time, change what the question is worth, start the clock
and add points.

**Not a coder?** You don't need this page. Pick a **ready-made game** when you
add a question (Connect, Who am I?, Blurred picture, Guess the sound, Put in
order, Rapid fire, Question grid) and fill in the boxes.

- [Hints without any code](#hints-without-any-code)
- [A question with a script](#a-question-with-a-script)
- [What `qnahut` can do](#what-qnahut-can-do)
- [Buttons only you can see](#buttons-only-you-can-see)
- [Looks](#looks)
- [Good to know](#good-to-know)

## Hints without any code

Add a question, choose **Your own HTML**, and paste this:

```html
<h2>Which animal is this?</h2>

<p data-step="1" data-points="30">It sleeps standing up</p>
<p data-step="2" data-points="20">It has a very long neck</p>
<p data-step="3" data-points="10">It is the tallest animal alive</p>

<h1 data-answer>Giraffe</h1>
```

Write the answer in the **Answer** box too. That is what puts the **Show
answer** button on your desk.

| Attribute          | What it does                                                          |
| ------------------ | --------------------------------------------------------------------- |
| `data-step="2"`    | Hidden until step 2. The first step is 1.                             |
| `data-points="20"` | The question is worth 20 from this step on.                           |
| `data-answer`      | Hidden until you press Show answer.                                   |
| `data-host`        | Shown only to you, on the desk and the phone remote, never the teams. |

The desk and the remote get a **Next hint** button. Every new step clears the
buzzers and restarts the clock, so everyone gets another go. The Right button
always gives what the question is worth at that moment.

## A question with a script

The page gets an object called `qnahut`. This question loses 5 points for each
letter you uncover:

```html
<h2>Name the city</h2>
<h1 id="word"></h1>

<script>
  const word = 'LISBON';

  qnahut.setup({
    steps: word.length,
    stepName: 'Letter',
    points: [30, 25, 20, 15, 10, 5],
    showsAnswer: true,
  });

  qnahut.onChange(({ step, revealed }) => {
    document.getElementById('word').textContent = [...word]
      .map((letter, i) => (revealed || i < step ? letter : '_'))
      .join(' ');
  });
</script>
```

The same page runs on your desk, on the remote and on the big screen. Only the
copies on the desk and the remote can change anything. The one on the big screen
follows. So write your page as a **drawing of the current state**: read
`qnahut` inside `onChange`, and don't keep your own counters.

## What `qnahut` can do

### Read

| Name              | Value                                                                       |
| ----------------- | --------------------------------------------------------------------------- |
| `qnahut.step`     | The current step, from 1.                                                   |
| `qnahut.steps`    | How many steps there are.                                                   |
| `qnahut.points`   | What an answer is worth now: `{ right, wrong }`.                            |
| `qnahut.revealed` | `true` while the answer is shown.                                           |
| `qnahut.state`    | Whatever you saved with `setState`.                                         |
| `qnahut.teams`    | `[{ id, name, score, kind }]`. `kind` is `'team'` or `'solo'`.              |
| `qnahut.buzzes`   | Who buzzed, first to last: `[{ teamId, name, after }]`, `after` in seconds. |
| `qnahut.answers`  | Typed answers, by team id.                                                  |
| `qnahut.seconds`  | Seconds left on the clock.                                                  |
| `qnahut.running`  | `true` while the clock runs.                                                |
| `qnahut.question` | `{ id, text, answer, points, wrong }` as you wrote them in the form.        |
| `qnahut.isHost`   | `true` on the desk and the remote, `false` on the big screen.               |

`qnahut.question.answer` can be read by the page on the big screen, so don't
print it until `revealed` is `true`.

### Follow

| Call                  | When your function runs                            |
| --------------------- | -------------------------------------------------- |
| `qnahut.onChange(fn)` | At once, then after every change except the clock. |
| `qnahut.onTick(fn)`   | At once, then every time the clock changes.        |

Both hand your function `qnahut` itself, so `onChange(({ step, teams }) => …)` works.

### Change

These do nothing on the big screen, so you never need to check first.

| Call                                   | What it does                                       |
| -------------------------------------- | -------------------------------------------------- |
| `qnahut.addScore(teamId, points)`      | Adds points. Use a minus number to take some away. |
| `qnahut.setPoints(right, wrong)`       | Changes what the Right and Wrong buttons give.     |
| `qnahut.next()` / `qnahut.back()`      | Moves one step.                                    |
| `qnahut.setState({ … })`               | Saves values and shows them on every screen.       |
| `qnahut.showAnswer()` / `hideAnswer()` | Same as the desk's button.                         |
| `qnahut.clearBuzzes()`                 | Lets everyone buzz again.                          |
| `qnahut.startTimer(seconds)`           | Starts the clock. Without a number it carries on.  |
| `qnahut.pauseTimer()` / `resetTimer()` | Pauses it, or puts it back to full.                |
| `qnahut.setup({ … })`                  | Tells the quiz how this question works. See below. |

Points added with `addScore` can be undone with the desk's **Undo**, like any others.

### Setup options

All of them are optional.

| Option        | Meaning                                                                          |
| ------------- | -------------------------------------------------------------------------------- |
| `steps`       | How many steps, up to 60.                                                        |
| `stepName`    | The word on the button: `'Clue'` gives **Next clue**.                            |
| `points`      | One number, or a list with one number for each step.                             |
| `wrong`       | What the Wrong button gives. `0` hides it.                                       |
| `freshStart`  | `true`: each new step clears the buzzers and restarts the clock.                 |
| `holdClock`   | `true`: the clock waits until it is started.                                     |
| `buzzers`     | `false`: phones say "Watch the big screen", and buzzing is off.                  |
| `showsAnswer` | `true`: your page draws the answer itself, so the plain answer board stays away. |
| `keep`        | `true`: where you were is remembered if you leave this question and come back.   |

## Buttons only you can see

Anything inside `data-host` stays off the big screen. This one gives a bonus:

```html
<h1>Bonus round</h1>
<h2 id="last"></h2>

<div data-host id="buttons"></div>

<script>
  const buttons = document.getElementById('buttons');

  qnahut.setup({ buzzers: false, holdClock: true, showsAnswer: true });

  qnahut.teams.forEach((team) => {
    const button = document.createElement('button');
    button.textContent = `+5 ${team.name}`;
    button.onclick = () => {
      qnahut.addScore(team.id, 5);
      qnahut.setState({ last: team.name });
    };
    buttons.append(button);
  });

  qnahut.onChange(({ state }) => {
    document.getElementById('last').textContent = state.last ? `Well done, ${state.last}!` : '';
  });
</script>
```

Give a button `class="main"`, `"right"` or `"wrong"` for the yellow, green or red style.

## Looks

Headings, text and buttons already match the quiz. Use the theme's colours so
your question still fits after a theme change:

`var(--accent)` `var(--success)` `var(--danger)` `var(--text)` `var(--muted)`
`var(--raised)` `var(--panel)` `var(--void)` `var(--font-display)` `var(--font-body)`

Use `rem` for sizes: `1rem` grows and shrinks with the board, so one page fits a
laptop and a hall projector.

## Good to know

- **It is sealed off.** The page runs in a sandbox. It can't read the quiz, the
  host password or anything else in the app, only ask for what is listed above.
  Still, only import quizzes from people you trust: a question's page can add points.
- **Pictures and sounds** from web links need the internet on the day. A
  `data:` link works without it.
- **Sound** may only start after someone has clicked once on the big screen.
- **Saved state** can hold about 20,000 characters. Don't put pictures in it.
- **Without** `qnahut`, `data-step`, `data-answer` or `data-host`, your HTML is
  shown the old way, inside the page itself. Questions you already have keep working.
