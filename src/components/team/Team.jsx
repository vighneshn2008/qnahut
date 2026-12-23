import { useEffect, useMemo, useState } from 'react';
import { useConfirm } from '../../context/DialogContext.jsx';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import Button from '../common/Button.jsx';

import { signed } from '../../utils/format.js';
import QuizEnded from '../common/QuizEnded.jsx';
import TeamStage from '../stage/TeamStage.jsx';

export default function Team() {
  const { quiz, teamSession, online, ended, buzz, submitTeamAnswer, enterRole, leaveTeam } =
    useQuiz();
  const { setView } = useNavigation();
  const confirm = useConfirm();
  const [answerDraft, setAnswerDraft] = useState('');

  const team = quiz?.teams.find((t) => t.id === teamSession?.teamId);
  const buzzer = quiz?.buzzer || { order: [], answers: {}, locked: false };
  const place = buzzer.order.findIndex((entry) => entry.teamId === team?.id);
  const alreadyBuzzed = place >= 0;
  const hasAnswered = team ? buzzer.answers[team.id] !== undefined : false;
  const requiresTextAnswer = quiz?.modes.requireTextAnswer === true;
  const isSlide = quiz?.currentIsSlide === true;
  // Handed the question after another team got it wrong.
  const isMyTurn = place === 0 && quiz?.isPassed === true;
  const canBuzz = online && !isSlide && !buzzer.locked && !alreadyBuzzed;
  const onStage = useMemo(
    () => (team ? [{ ...team, buzzed: alreadyBuzzed }] : []),
    [team, alreadyBuzzed],
  );

  useEffect(() => {
    enterRole('team');
  }, [enterRole]);

  // A new question starts with an empty box.
  useEffect(() => {
    setAnswerDraft('');
  }, [quiz?.buzzerEpoch]);

  if (ended) {
    return (
      <main className="phone phone-message">
        <QuizEnded until={ended}>
          {team && (
            <p className="ended-score">
              {team.name}: <strong>{team.score}</strong>
            </p>
          )}
          <Button
            variant={ended === 'over' ? 'primary' : 'ghost'}
            onClick={() => {
              leaveTeam();
              setView(VIEWS.JOIN);
            }}
          >
            Join another quiz
          </Button>
        </QuizEnded>
      </main>
    );
  }

  if (!teamSession || !team) {
    return (
      <main className="phone phone-message">
        <h1>{teamSession ? 'Connecting to the quiz…' : 'You have not joined a team yet'}</h1>
        {teamSession ? (
          <Button onClick={leaveTeam}>Join a different quiz</Button>
        ) : (
          <Button variant="primary" onClick={() => setView(VIEWS.JOIN)}>
            Enter a code
          </Button>
        )}
      </main>
    );
  }

  function handleBuzz() {
    navigator.vibrate?.(60);
    buzz();
  }

  function handleSubmitAnswer(event) {
    event.preventDefault();
    submitTeamAnswer(answerDraft);
  }

  async function handleLeave() {
    const options = { text: 'You can join again with your code.', yes: 'Leave' };
    if (await confirm(`Leave ${team.name}?`, options)) leaveTeam();
  }

  function statusMessage() {
    if (!online) return 'Reconnecting…';
    if (isSlide) return 'Next question coming up';
    if (quiz.pouncing && !hasAnswered) {
      const { right, wrong } = quiz.pouncing;
      return `Sure? Pounce! Right ${signed(right)}, wrong ${signed(wrong)}`;
    }
    if (quiz.pouncing || quiz.hasPounced) return 'You pounced! Your answer is locked in';
    if (hasAnswered) return 'Answer sent';
    if (quiz.isOut) return 'You’ve had your go';
    if (isMyTurn) return 'Your turn! Answer now';
    if (place === 0 && !requiresTextAnswer) return 'You’re first! Answer now';
    if (alreadyBuzzed) return `You buzzed. Number ${place + 1} in line`;
    if (buzzer.locked)
      return quiz.isPassed ? 'Another team is answering' : 'Another team was first';
    if (quiz.isPassed) return 'Open again! Tap if you know it';
    return requiresTextAnswer ? 'Type your answer' : 'Tap when you know it';
  }

  const usesBuzzer = (quiz.modes.buzzer || requiresTextAnswer) && !quiz.buzzersOff;
  const showsForm =
    requiresTextAnswer && !isSlide && !hasAnswered && (!buzzer.locked || place >= 0);

  return (
    <main className="phone">
      <h1 className="phone-team">
        <span>{team.name}</span>
        <strong>{team.score}</strong>
      </h1>
      <TeamStage teams={onStage} view="solo" className="phone-stage" />

      {usesBuzzer ? (
        <div className="phone-controls">
          <p role="status" className="team-status">
            {statusMessage()}
          </p>
          {!requiresTextAnswer && (
            <button
              type="button"
              // Pressing down counts, not letting go. A click without a pointer is the keyboard.
              onPointerDown={canBuzz ? handleBuzz : undefined}
              onClick={(event) => event.detail === 0 && handleBuzz()}
              disabled={!canBuzz}
              className={`buzzer ${alreadyBuzzed ? 'is-mine' : ''}`}
            >
              <span className="buzzer-cap">BUZZ</span>
            </button>
          )}
          {showsForm && (
            <form onSubmit={handleSubmitAnswer} className="phone-form">
              <input
                className="input"
                aria-label="Your answer"
                placeholder="Your answer"
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                maxLength={500}
                // A pounce is a choice, so the keyboard waits until it is wanted.
                autoFocus={!quiz.pouncing}
              />
              <Button type="submit" variant="primary" block disabled={!answerDraft.trim()}>
                {quiz.pouncing ? 'Pounce' : 'Send answer'}
              </Button>
            </form>
          )}
        </div>
      ) : (
        <p role="status" className="team-status">
          {quiz.hasPounced || isMyTurn ? statusMessage() : 'Watch the big screen'}
        </p>
      )}

      <Button variant="ghost" className="phone-leave" onClick={handleLeave}>
        Leave team
      </Button>
    </main>
  );
}
