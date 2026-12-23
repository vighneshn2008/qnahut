import { useMemo } from 'react';
import { teamsProblem } from '../../utils/quizFactory.js';
import TeamEditor from '../common/TeamEditor.jsx';
import TeamStage from '../stage/TeamStage.jsx';

export default function StepTeams({ draft, updateDraft }) {
  const problem = teamsProblem(draft.teams);
  const seated = useMemo(
    () => draft.teams.map((team, look) => ({ ...team, look, hideScore: true })),
    [draft.teams],
  );

  return (
    <div className="stack gap-md">
      <TeamStage teams={seated} view="play" share={0.92} className="wizard-stage" />
      <TeamEditor teams={draft.teams} minimum={2} onChange={(teams) => updateDraft({ teams })} />
      {problem && (
        <p role="alert" className="form-error">
          {problem}
        </p>
      )}
    </div>
  );
}
