/**
 * Which team sits at which table. Once the big screen has introduced the teams, every phone
 * shows the same squares. A team takes one, nobody else can take it any more, and behind it
 * is one of the tables that are left.
 *
 * `quiz.tables` is null until then, and `{ isOpen, count, picks }` after, with
 * `{ square, table }` for every team in `picks`. Both numbers start at 0.
 */

const NEW = (count) => ({ isOpen: true, count, picks: {} });
const pickOf = (quiz, teamId) =>
  Object.hasOwn(quiz.tables.picks, teamId) ? quiz.tables.picks[teamId] : null;

/** Whether the teams pick tables after their intros: only before anybody has points. */
export function canPickTables(quiz, connectedIds) {
  return (
    quiz.projectorView === 'intro' &&
    !quiz.tables &&
    quiz.teams.length > 1 &&
    quiz.teams.every((team) => !Number(team.score)) &&
    quiz.teams.some((team) => connectedIds.includes(team.id))
  );
}

export const openTables = (quiz) => ({ ...quiz, tables: NEW(quiz.teams.length) });

function free({ count, picks }, what) {
  const taken = new Set(Object.values(picks).map((pick) => pick[what]));
  return Array.from({ length: count }, (_, i) => i).filter((i) => !taken.has(i));
}

const anyOf = (list, random) => list[Math.floor(random() * list.length)];

/**
 * A team takes a square, or any that is left if it doesn't say which. Returns the same quiz
 * when it can't.
 */
export function pickSquare(quiz, teamId, square, random = Math.random) {
  if (!quiz.tables?.isOpen || pickOf(quiz, teamId)) return quiz;
  if (!quiz.teams.some((team) => team.id === teamId)) return quiz;
  const squares = free(quiz.tables, 'square');
  const chosen = square ?? anyOf(squares, random);
  if (!squares.includes(chosen)) return quiz;
  const pick = { square: chosen, table: anyOf(free(quiz.tables, 'table'), random) };
  return {
    ...quiz,
    tables: { ...quiz.tables, picks: { ...quiz.tables.picks, [teamId]: pick } },
  };
}

/** The teams from the first table to the last. Those without one fill the gaps. */
export function teamsByTable({ teams, tables }) {
  if (!tables) return teams;
  const at = new Map(Object.entries(tables.picks).map(([id, { table }]) => [table, id]));
  const waiting = teams.filter((team) => !Object.hasOwn(tables.picks, team.id));
  return teams.map((_, i) =>
    at.has(i) ? teams.find((team) => team.id === at.get(i)) : waiting.shift(),
  );
}

/** Teams that haven't picked get what is left, and everybody moves to their table. */
export function closeTables(quiz, random = Math.random) {
  if (!quiz.tables?.isOpen) return quiz;
  const full = quiz.teams.reduce((next, { id }) => pickSquare(next, id, undefined, random), quiz);
  // The players of a team stay the same people, wherever they sit.
  const teams = full.teams.map((team, i) => ({ ...team, look: team.look ?? i }));
  return {
    ...full,
    teams: teamsByTable({ ...full, teams }),
    tables: { ...full.tables, isOpen: false },
  };
}

/** Whether nobody who is here still has to pick. */
export const allPicked = (quiz, connectedIds) =>
  connectedIds.every((id) => pickOf(quiz, id) || !quiz.teams.some((team) => team.id === id));

/** After a change on the desk: the teams may be others, or the show may have moved on. */
export function settleTables(quiz, random) {
  const { tables, teams } = quiz;
  if (!tables) return quiz;
  const isSame =
    tables.count === teams.length &&
    Object.keys(tables.picks).every((id) => teams.some((team) => team.id === id));
  if (!isSame) return { ...quiz, tables: tables.isOpen ? NEW(teams.length) : null };
  return quiz.projectorView === 'intro' ? quiz : closeTables(quiz, random);
}

/** What one team's phone needs to know, while the big screen is about the tables. */
export function tablesFor(quiz, teamId) {
  if (!quiz.tables || quiz.projectorView !== 'intro') return null;
  const { isOpen, count, picks } = quiz.tables;
  return {
    isOpen,
    count,
    taken: Object.values(picks).map(({ square }) => square),
    mine: pickOf(quiz, teamId),
  };
}

/** Squares have letters, so that nobody takes them for the numbers of the tables. */
export const squareName = (square) =>
  String.fromCharCode(65 + (square % 26)) + (square < 26 ? '' : Math.floor(square / 26) + 1);
