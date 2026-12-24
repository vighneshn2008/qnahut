/** Questions to play with on the page, all from docs/question-types.md. */
export const EXAMPLES = [
  {
    file: 'hints.html',
    code: `<h2>Which animal is this?</h2>

<p data-step="1" data-points="30">It sleeps standing up</p>
<p data-step="2" data-points="20">It has a very long neck</p>
<p data-step="3" data-points="10">It is the tallest animal alive</p>

<h1 data-answer>Giraffe</h1>`,
  },
  {
    file: 'letters.html',
    code: `<h2>Name the city</h2>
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
</script>`,
  },
  {
    file: 'bonus.html',
    code: `<h1>Bonus round</h1>
<h2 id="last"></h2>

<!-- Only you see these buttons -->
<div data-host id="buttons"></div>

<script>
  qnahut.teams.forEach((team) => {
    const button = document.createElement('button');
    button.textContent = '+5 ' + team.name;
    button.onclick = () => {
      qnahut.addScore(team.id, 5);
      qnahut.setState({ last: team.name });
    };
    document.getElementById('buttons').append(button);
  });

  qnahut.onChange(({ state }) => {
    document.getElementById('last').textContent =
      state.last ? 'Well done, ' + state.last : 'Who gets five?';
  });
</script>`,
  },
];
