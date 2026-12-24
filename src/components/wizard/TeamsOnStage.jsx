import { useEffect, useMemo, useState } from 'react';
import TeamStage from '../stage/TeamStage.jsx';

/** The teams of a new quiz behind their desks. `isReady` lets the whole set go off once. */
export default function TeamsOnStage({ teams, isReady = false }) {
  // Undefined while it starts, and null on a device that can't show it.
  const [stage, setStage] = useState();
  const seated = useMemo(
    () => teams.map((team, look) => ({ ...team, look, hideScore: true })),
    [teams],
  );

  useEffect(() => {
    if (!stage || !isReady) return undefined;
    const timer = window.setTimeout(stage.salute, 700);
    return () => window.clearTimeout(timer);
  }, [stage, isReady]);

  if (stage === null) return null;
  return <TeamStage teams={seated} share={0.92} className="wizard-stage" onStage={setStage} />;
}
