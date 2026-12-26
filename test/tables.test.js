import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  allPicked,
  canPickTables,
  closeTables,
  openTables,
  pickSquare,
  settleTables,
  squareName,
  tablesFor,
  teamsByTable,
} from '../server/tables.js';
import { quizReducer } from '../src/state/quizReducer.js';

const make = (count = 4) => ({
  projectorView: 'intro',
  tables: null,
  teams: Array.from({ length: count }, (_, i) => ({ id: `t${i}`, name: `Team ${i}`, score: 0 })),
});
const ids = ({ teams }) => teams.map(({ id }) => id);

test('teams pick tables after the intros, and only before the first points', () => {
  const quiz = make();
  assert.equal(canPickTables(quiz, ['t1']), true);
  assert.equal(canPickTables(quiz, []), false);
  assert.equal(canPickTables(make(1), ['t0']), false);
  assert.equal(canPickTables(openTables(quiz), ['t1']), false);
  assert.equal(canPickTables({ ...quiz, projectorView: 'question' }, ['t1']), false);
  const teams = quiz.teams.map((team, i) => ({ ...team, score: i }));
  assert.equal(canPickTables({ ...quiz, teams }, ['t1']), false);
});

test('a square and a table belong to one team only', () => {
  const open = openTables(make());
  const first = pickSquare(open, 't2', 1);
  assert.equal(first.tables.picks.t2.square, 1);
  assert.equal(pickSquare(first, 't0', 1), first);
  assert.equal(pickSquare(first, 't2', 3), first);
  for (const wrong of [-1, 4, 0.5, NaN]) assert.equal(pickSquare(first, 't0', wrong), first);
  assert.equal(pickSquare(first, 'stranger', 0), first);
  assert.equal(pickSquare(make(), 't0', 0).tables, null);
});

test('at the end every team has a table and keeps its players', () => {
  for (let round = 0; round < 50; round += 1) {
    const open = pickSquare(openTables(make(7)), 't5', 2);
    const { table } = open.tables.picks.t5;
    assert.equal(teamsByTable(open)[table].id, 't5');
    assert.deepEqual(ids({ teams: teamsByTable(open) }).sort(), ids(open));
    const done = closeTables(open);
    assert.equal(done.tables.isOpen, false);
    assert.deepEqual(ids(done).sort(), ids(open));
    for (const [i, team] of done.teams.entries()) {
      assert.equal(done.tables.picks[team.id].table, i);
      assert.equal(`t${team.look}`, team.id);
    }
    assert.equal(done.teams[table].id, 't5');
  }
});

test('every table is as likely as the others', () => {
  const counts = [0, 0, 0];
  for (let i = 0; i < 3000; i += 1)
    counts[pickSquare(openTables(make(3)), 't0', 0).tables.picks.t0.table] += 1;
  for (const count of counts) assert.ok(count > 850 && count < 1150, `${counts}`);
});

test('moving on seats the rest, and another set of teams starts again', () => {
  const open = pickSquare(openTables(make()), 't2', 1);
  assert.equal(settleTables(open), open);
  const moved = settleTables({ ...open, projectorView: 'question' });
  assert.equal(moved.tables.isOpen, false);
  assert.equal(Object.keys(moved.tables.picks).length, 4);
  const fewer = settleTables({ ...open, teams: open.teams.slice(1) });
  assert.deepEqual(fewer.tables, { isOpen: true, count: 3, picks: {} });
  assert.equal(settleTables({ ...moved, teams: moved.teams.slice(1) }).tables, null);
});

test('only teams that are here have to pick', () => {
  const open = pickSquare(openTables(make()), 't2', 1);
  assert.equal(allPicked(open, ['t2']), true);
  assert.equal(allPicked(open, ['t2', 't3']), false);
});

test('a phone hears which squares are gone, but not who sits where', () => {
  const open = pickSquare(openTables(make()), 't2', 1);
  assert.deepEqual(tablesFor(open, 't0'), { isOpen: true, count: 4, taken: [1], mine: null });
  assert.equal(tablesFor(open, 't2').mine.square, 1);
  assert.equal(tablesFor({ ...open, projectorView: 'question' }, 't0'), null);
  assert.deepEqual([0, 25, 26].map(squareName), ['A', 'Z', 'A2']);
});

test('showing the intros again clears the tables of the last time', () => {
  const show = (state, payload) => quizReducer(state, { type: 'SET_PROJECTOR_VIEW', payload });
  const done = closeTables(openTables(make()));
  assert.equal(show(done, 'intro').tables, done.tables);
  assert.ok(show(done, 'question').tables);
  assert.equal(show(show(done, 'question'), 'intro').tables, null);
});
