import { teamsProblem } from '../../utils/quizFactory.js';
import TeamEditor from '../common/TeamEditor.jsx';
import TeamsOnStage from './TeamsOnStage.jsx';

export default function StepTeams({ draft, updateDraft }) {
  const problem = teamsProblem(draft.teams);

  return (
    <div className="stack gap-md">
      <TeamsOnStage teams={draft.teams} />
      <TeamEditor teams={draft.teams} minimum={2} onChange={(teams) => updateDraft({ teams })} />
      {problem && (
        <p role="alert" className="form-error">
          {problem}
        </p>
      )}
    </div>
  );
}
