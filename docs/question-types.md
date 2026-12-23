# Make your own question type

Text, pictures and video are only the start. You can fill in a ready-made game, or
build a question that nobody has seen before.

- [Ready-made games](#ready-made-games)
- [Your first own question](#your-first-own-question)
- [Make it move with a script](#make-it-move-with-a-script)
- [Match the theme](#match-the-theme)
- [Decide what a wrong answer does](#decide-what-a-wrong-answer-does)
- [Before the quiz](#before-the-quiz)

## Ready-made games

No code needed. Choose one under **Type** and fill in the boxes.

| Game            | What happens                                                        |
| --------------- | ------------------------------------------------------------------- |
| Connect         | Pictures or words appear one by one. Teams guess what links them.   |
| Who am I?       | Clues about a person, place or thing, from hard to easy.            |
| Blurred picture | A picture gets clearer in five looks. Early guesses are worth more. |
| Guess the sound | A clip plays for 3 seconds, then 7, then 15, then all of it.        |
| Put in order    | The items are shown mixed up. Show answer slides them into place.   |
| Rapid fire      | One team against the clock. Add one of these for each team.         |
| Question grid   | Teams pick a topic and a number. Bigger numbers are harder.         |

## Your first own question

A question of your own is a small web page. This one gives three hints, and each hint
is worth less than the one before.

1. Add a question and set **Type** to **Your own HTML**.
2. Paste this into **HTML content**:

   ```html
   <h2>Which animal is this?</h2>

   <p data-step="1" data-points="30">It sleeps standing up</p>
   <p data-step="2" data-points="20">It has a very long neck</p>
   <p data-step="3" data-points="10">It is the tallest animal alive</p>

   <h1 data-answer>Giraffe</h1>
   ```

3. Write `Giraffe` in the **Answer** box too. That puts **Show answer** on your desk.

You now have a **Next hint** button. Every hint clears the buzzers and restarts the
clock, and the points follow by themselves. Four attributes do all of it:

| Attribute          | What it does                                 |
| ------------------ | -------------------------------------------- |
| `data-step="2"`    | Hidden until step 2. The first step is 1.    |
| `data-points="20"` | The question is worth 20 from this step on.  |
| `data-answer`      | Hidden until you press Show answer.          |
| `data-host`        | Only you see it, on the desk and the remote. |

## Make it move with a script

With a script a question can do anything a web page can. The page gets an object
called `qnahut`. This one uncovers a city letter by letter:

```html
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

`setup` says how the question works. `onChange` runs after every change, and draws what
it is told. The same page runs on your desk and on the big screen, so always draw from
what `qnahut` gives you and don't count for yourself.

It can also give points, start the clock, react to buzzes and show buttons only you can
see. The [full list](https://github.com/vighneshn2008/qnahut/blob/main/docs/html-questions.md)
has every command.

## Match the theme

Headings, text and buttons already use the quiz's look. For anything else, use its
colours, so your question still fits after a theme change:

```html
<div style="background: var(--panel); color: var(--accent); border-radius: 1rem">
  Worth double tonight
</div>
```

There are `--accent`, `--success`, `--danger`, `--text`, `--muted`, `--raised`,
`--panel`, `--void`, `--font-display` and `--font-body`. Give sizes in `rem`. They grow
with the board, so one page fits a laptop and a hall projector.

## Decide what a wrong answer does

Every question has **After a wrong answer** in its settings:

- **The question is over.** This is how it starts.
- **The other teams can buzz.** The team that was wrong sits out.
- **The next team gets it.** It goes from table to table until someone is right.

You can also make it worth less once it has been passed on.

## Before the quiz

- **Play it once.** Start the quiz, step through the question and look at the big
  screen, not only at your desk.
- **Use uploads for pictures and sound.** A web link needs the internet on the day.
- **Share it.** Your question is saved inside the quiz file, so anyone who opens the
  file has it too. Only open quizzes from people you trust, because a question's page
  can add points.
