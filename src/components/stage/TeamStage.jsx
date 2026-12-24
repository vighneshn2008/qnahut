import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext.jsx';

/**
 * Mounts the live 3D set. It watches the teams it is given: a new buzz makes
 * the player hit the button, a higher score a cheer, a lower one a sigh.
 *
 * `act` tells two scenes of the same `view` apart, such as one round right after another,
 * and `opening` picks how a round opens. Without `tables`, a team is only there while the
 * camera is on it.
 * `onStage` receives the stage once it runs, or null if this device can't.
 */
export default function TeamStage({
  teams,
  view = 'play',
  act = '',
  opening = 0,
  share = 0.4,
  tables = true,
  focusId = null,
  paused = false,
  className = '',
  onStage,
}) {
  const canvasRef = useRef(null);
  const [stage, setStage] = useState(null);
  const { theme } = useTheme();
  const { colors, effects } = theme;
  const calm = effects.motion === 'calm';
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const onStageRef = useRef(onStage);
  onStageRef.current = onStage;
  const previousRef = useRef(new Map());

  useEffect(() => {
    const canvas = canvasRef.current;
    let active = true;
    let created = null;
    let observer;

    import('./teamStage.js')
      .then(({ createTeamStage }) => {
        if (!active) return;
        created = createTeamStage(canvas, {
          colors: themeRef.current.colors,
          effects: themeRef.current.effects,
          compact: window.innerWidth < 760,
          still: calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        });
        const fit = () => created.resize(canvas.clientWidth, canvas.clientHeight);
        observer = new ResizeObserver(fit);
        observer.observe(canvas);
        fit();
        setStage(created);
        onStageRef.current?.(created);
      })
      .catch((error) => {
        console.warn('The 3D stage could not start.', error);
        if (active) onStageRef.current?.(null);
      });

    return () => {
      active = false;
      observer?.disconnect();
      created?.dispose();
      setStage(null);
    };
  }, [calm]);

  useEffect(() => {
    if (!stage) return undefined;
    function run() {
      if (paused || document.hidden) stage.stop();
      else stage.start();
    }
    run();
    document.addEventListener('visibilitychange', run);
    return () => document.removeEventListener('visibilitychange', run);
  }, [stage, paused]);

  useEffect(() => stage?.setTheme(colors, effects), [stage, colors, effects]);
  useEffect(() => stage?.setBackdrop(theme.backgroundImage), [stage, theme.backgroundImage]);
  useEffect(() => stage?.setShare(share), [stage, share]);
  useEffect(() => stage?.setTables(tables), [stage, tables]);
  useEffect(() => stage?.setFocus(focusId), [stage, focusId]);

  useEffect(() => {
    if (!stage) return;
    stage.setTeams(teams);
    for (const team of teams) {
      const before = previousRef.current.get(team.id);
      if (before) {
        const points = team.hideScore ? 0 : team.score - before.score;
        if (team.buzzed && !before.buzzed) stage.buzz(team.id, team.isPassedOn);
        if (team.score > before.score) stage.cheer(team.id, points);
        if (team.score < before.score) stage.sigh(team.id, points);
      }
    }
    previousRef.current = new Map(teams.map((team) => [team.id, team]));
  }, [stage, teams]);

  // After the teams, so the podium is built from the current scores.
  useEffect(() => stage?.setView(view, act, opening), [stage, view, act, opening]);

  return <canvas ref={canvasRef} className={`team-stage ${className}`} aria-hidden="true" />;
}
