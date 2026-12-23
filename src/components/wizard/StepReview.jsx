export default function StepReview({ draft }) {
  const questions = draft.questions.filter((question) => !question.isSlide).length;
  const slides = draft.questions.length - questions;
  const solos = draft.teams.filter((team) => team.kind === 'solo').length;
  const teams = draft.teams.length - solos;

  return (
    <div className="stack gap-md">
      <p className="review-name">{draft.name || 'Your quiz has no name yet'}</p>
      <dl className="review-numbers">
        {teams > 0 && <Count value={teams} one="team" many="teams" />}
        {solos > 0 && <Count value={solos} one="individual" many="individuals" />}
        <Count value={questions} one="question" many="questions" />
        {slides > 0 && <Count value={slides} one="slide" many="slides" />}
      </dl>
      <p>
        Next you’ll see the quiz master’s desk. Open the big screen from there, then invite your
        teams. You can still change everything during the quiz.
      </p>
    </div>
  );
}

function Count({ value, one, many }) {
  return (
    <div>
      <dt>{value === 1 ? one : many}</dt>
      <dd>{value}</dd>
    </div>
  );
}
