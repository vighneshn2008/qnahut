import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import WebSocket from 'ws';
import { createHub } from '../server/hub.js';
import { hashPassword } from '../server/password.js';

const HOST_KEY = 'a'.repeat(48);
const HASH = await hashPassword('secret');
let server;
let base;
let fromHostMachine = true;
const sockets = [];

const quiz = (overrides = {}) => ({
  id: 'quiz-1',
  name: 'Night',
  // A desk from before 2.0.1 may still send the password itself.
  hostPassword: 'secret',
  passwordHash: HASH,
  modes: { buzzer: true, allowMultipleBuzzes: false, requireTextAnswer: false },
  questions: [{ id: 'q1', text: 'Capital?', answer: 'Canberra' }],
  currentQuestionIndex: 0,
  buzzerEpoch: 0,
  teams: [
    { id: 't1', name: 'One', code: '1001', email: '', score: 0 },
    { id: 't2', name: 'Two', code: '1002', email: '', score: 0 },
  ],
  ...overrides,
});

before(async () => {
  const hub = createHub({ isHostMachine: () => fromHostMachine });
  server = http.createServer((req, res) =>
    hub.middleware(req, res, () => {
      res.statusCode = 404;
      res.end('{}');
    }),
  );
  hub.attach(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `127.0.0.1:${server.address().port}`;
});

after(() => {
  sockets.forEach((socket) => socket.terminate());
  server.closeAllConnections();
  server.close();
});

async function call(method, path, body, key) {
  const response = await fetch(`http://${base}${path}`, {
    method,
    headers: key ? { Authorization: `Bearer ${key}` } : {},
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

const publish = (value, baseRevision = 0, key = HOST_KEY) =>
  call('PUT', `/__qnahut-quiz/${value.id}`, { quiz: value, baseRevision }, key);

/** Subscribes and collects messages; `next` waits for one that matches. */
async function subscribe(credentials) {
  const socket = new WebSocket(`ws://${base}/__qnahut-ws`);
  sockets.push(socket);
  const inbox = [];
  const waiting = new Set();
  socket.on('message', (raw) => {
    inbox.push(JSON.parse(raw.toString()));
    waiting.forEach((check) => check());
  });
  await new Promise((resolve) => socket.once('open', resolve));
  socket.send(JSON.stringify({ type: 'SUBSCRIBE', quizId: 'quiz-1', ...credentials }));
  const next = (type, match = () => true) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`No ${type} message`)), 2000);
      const check = () => {
        const index = inbox.findIndex((m) => m.type === type && match(m));
        if (index < 0) return;
        clearTimeout(timer);
        waiting.delete(check);
        resolve(inbox.splice(0, index + 1).at(-1));
      };
      waiting.add(check);
      check();
    });
  return { socket, next, send: (message) => socket.send(JSON.stringify(message)) };
}

const join = (identifier) => call('POST', '/__qnahut-join', { identifier });

test('only the host computer can start a quiz', async () => {
  fromHostMachine = false;
  assert.equal((await publish(quiz())).status, 403);
  fromHostMachine = true;
  assert.equal((await publish(quiz())).status, 200);
});

test('a wrong key cannot overwrite a quiz', async () => {
  assert.equal((await publish(quiz({ name: 'Stolen' }), 99, 'b'.repeat(48))).status, 403);
});

test('a stale write is refused with the newer quiz', async () => {
  const result = await publish(quiz({ name: 'Old' }), 0);
  assert.equal(result.status, 409);
  assert.equal(result.body.quiz.name, 'Night');
});

test('the public endpoint gives away no secrets', async () => {
  const { body } = await call('GET', '/__qnahut-active');
  assert.deepEqual(Object.keys(body).sort(), ['id', 'name']);
});

test('teams never receive questions, answers, codes or the password', async () => {
  const { body: session } = await join('1001');
  const team = await subscribe({ key: session.teamKey, teamId: session.teamId });
  const state = await team.next('STATE');
  const text = JSON.stringify(state);
  for (const secret of ['Canberra', 'Capital?', '1002', 'secret', HASH, HOST_KEY]) {
    assert.ok(!text.includes(secret), `leaked ${secret}`);
  }
  team.socket.close();
});

test('the projector reads answers but not the password', async () => {
  const host = await subscribe({ key: HOST_KEY });
  const { screenKey } = await host.next('STATE');
  const screen = await subscribe({ key: screenKey });
  const state = await screen.next('STATE');
  assert.equal(state.quiz.questions[0].answer, 'Canberra');
  const text = JSON.stringify(state);
  for (const secret of ['secret', HASH, '1002', HOST_KEY]) assert.ok(!text.includes(secret));
});

test('the server orders buzzes, times them and enforces the lock', async () => {
  const host = await subscribe({ key: HOST_KEY });
  const phones = [];
  for (const code of ['1001', '1002']) {
    const { body } = await join(code);
    const phone = await subscribe({ key: body.teamKey, teamId: body.teamId });
    await phone.next('BUZZER');
    phones.push(phone);
  }
  const before = Date.now();
  phones[0].send({ type: 'BUZZ', epoch: 0, time: 1 });
  const first = await host.next('BUZZER', (m) => m.buzzer.order.length === 1);
  assert.equal(first.buzzer.order[0].teamId, 't1');
  assert.ok(first.buzzer.order[0].time >= before);
  assert.equal(first.buzzer.locked, true);

  phones[1].send({ type: 'BUZZ', epoch: 0 });
  // A publish afterwards must keep exactly the one accepted buzz.
  const current = await subscribe({ key: HOST_KEY });
  const { revision } = await current.next('STATE');
  const again = await subscribe({ key: HOST_KEY });
  assert.equal((await again.next('BUZZER')).buzzer.order.length, 1);

  // The next round clears it, and a late press for the old round is ignored.
  assert.equal((await publish(quiz({ buzzerEpoch: 1 }), revision)).status, 200);
  await host.next('BUZZER', (m) => m.buzzer.epoch === 1);
  phones[1].send({ type: 'BUZZ', epoch: 0 });
  phones[0].send({ type: 'BUZZ', epoch: 1 });
  const second = await host.next('BUZZER', (m) => m.buzzer.order.length === 1);
  assert.equal(second.buzzer.order[0].teamId, 't1');
});

test('teams pick their tables on their phones once the big screen is done with the intros', async () => {
  const seen = await (await subscribe({ key: HOST_KEY })).next('STATE');
  const start = quiz({ buzzerEpoch: 2, projectorView: 'intro', tables: null });
  const { status, body } = await publish(start, seen.revision);
  assert.equal(status, 200);
  const host = await subscribe({ key: HOST_KEY });
  const { screenKey } = await host.next('STATE');
  const phones = [];
  for (const code of ['1001', '1002']) {
    const { body: session } = await join(code);
    phones.push(await subscribe({ key: session.teamKey, teamId: session.teamId }));
    await phones.at(-1).next('BUZZER');
  }

  // Only a big screen can say so.
  phones[0].send({ type: 'INTROS_DONE' });
  phones[0].send({ type: 'PICK', square: 0 });
  const screen = await subscribe({ key: screenKey });
  await screen.next('BUZZER');
  screen.send({ type: 'INTROS_DONE' });
  const open = await phones[1].next('STATE', (m) => m.quiz.tables);
  assert.deepEqual(open.quiz.tables, { isOpen: true, count: 2, taken: [], mine: null });

  phones[0].send({ type: 'PICK', square: 1 });
  await phones[1].next('STATE', (m) => m.quiz.tables?.taken.includes(1));
  phones[1].send({ type: 'PICK', square: 1 });
  // A buzzer without a screen gets the square that is left, and that is no buzz.
  phones[1].send({ type: 'BUZZ', epoch: 2 });
  const done = await host.next('STATE', (m) => m.quiz.tables && !m.quiz.tables.isOpen);
  const { picks } = done.quiz.tables;
  assert.deepEqual([picks.t1.square, picks.t2.square], [1, 0]);
  done.quiz.teams.forEach((team, i) => assert.equal(picks[team.id].table, i));
  assert.ok(done.revision > body.revision);
  const late = await subscribe({ key: HOST_KEY });
  assert.equal((await late.next('BUZZER')).buzzer.order.length, 0);
  // The desk goes on from there.
  const next = { ...done.quiz, projectorView: 'question', teams: start.teams };
  assert.equal((await publish(next, done.revision)).status, 200);
});

const login = (password) => call('POST', '/__qnahut-login', { password });

test('a remote runs the show but cannot edit the quiz or see its secrets', async () => {
  const { remoteKey } = (await login('secret')).body;
  assert.notEqual(remoteKey, HOST_KEY);
  const remote = await subscribe({ key: remoteKey });
  const { quiz: seen, revision } = await remote.next('STATE');
  const text = JSON.stringify(seen);
  for (const secret of ['secret', HASH, '1001', HOST_KEY]) assert.ok(!text.includes(secret));

  const changed = {
    ...seen,
    name: 'Taken over',
    questions: [],
    projectorView: 'leaderboard',
    teams: seen.teams.map((team) => ({ ...team, name: 'X', score: 10 })),
  };
  assert.equal((await publish(changed, revision, remoteKey)).status, 200);
  const host = await subscribe({ key: HOST_KEY });
  const { quiz: after, revision: next } = await host.next('STATE');
  assert.equal(after.projectorView, 'leaderboard');
  assert.equal(after.teams[0].score, 10);
  assert.equal(after.name, 'Night');
  assert.equal(after.questions.length, 1);
  assert.deepEqual([after.teams[0].name, after.teams[0].code], ['One', '1001']);
  assert.equal(after.passwordHash, HASH);

  // "Disconnect phones" on the desk locks the remote out at once.
  const closed = new Promise((resolve) => remote.socket.once('close', resolve));
  assert.equal((await publish({ ...after, remoteEpoch: 1 }, next)).status, 200);
  assert.equal(await closed, 4003);
  assert.equal((await publish(changed, next + 1, remoteKey)).status, 403);
});

test('teams pounce at the same time, and never see what another team typed', async () => {
  const host = await subscribe({ key: HOST_KEY });
  const { revision } = await host.next('STATE');
  const questions = [{ id: 'q1', text: 'Capital?', pointsCorrect: 10, modes: { pounce: true } }];
  const pouncing = quiz({ buzzerEpoch: 5, questions });
  const published = await publish(pouncing, revision);
  assert.equal(published.status, 200);

  const [one, two] = await Promise.all(
    ['1001', '1002'].map(async (code) => {
      const { body } = await join(code);
      return subscribe({ key: body.teamKey, teamId: body.teamId });
    }),
  );
  const { quiz: seen } = await one.next('STATE');
  assert.deepEqual(seen.pouncing, { right: 20, wrong: 0 });

  one.send({ type: 'ANSWER', epoch: 5, text: 'Canberra' });
  const heard = await two.next('BUZZER', (m) => m.buzzer.order.length === 1);
  assert.ok(!JSON.stringify(heard).includes('Canberra'));
  assert.equal(heard.buzzer.locked, false);
  const { buzzer } = await host.next('BUZZER', (m) => m.buzzer.answers.t1);
  assert.deepEqual(buzzer.answers, { t1: 'Canberra' });

  const closed = { ...pouncing, buzzerEpoch: 6, pounce: { answers: buzzer.answers } };
  assert.equal((await publish(closed, published.body.revision)).status, 200);
  const { quiz: after } = await two.next('STATE', (m) => m.quiz.buzzerEpoch === 6);
  assert.ok(!JSON.stringify(after).includes('Canberra'));
  assert.deepEqual([after.pouncing, after.hasPounced], [null, false]);

  // The team that pounced is out; the other one may buzz.
  one.send({ type: 'BUZZ', epoch: 6 });
  two.send({ type: 'BUZZ', epoch: 6 });
  const last = await host.next('BUZZER', (m) => m.buzzer.epoch === 6 && m.buzzer.order.length);
  assert.deepEqual(
    last.buzzer.order.map((entry) => entry.teamId),
    ['t2'],
  );
});

test('a team only hears about changes it can see', async () => {
  const { body } = await join('1001');
  const team = await subscribe({ key: body.teamKey, teamId: body.teamId });
  await team.next('BUZZER');
  const received = [];
  team.socket.on('message', (raw) => received.push(JSON.parse(raw.toString()).type));
  const desk = await subscribe({ key: HOST_KEY });
  const { quiz: current, revision } = await desk.next('STATE');
  await publish({ ...current, projectorView: 'timer' }, revision);
  team.send({ type: 'PING', id: 7 });
  assert.equal((await team.next('PONG')).id, 7);
  assert.deepEqual(received, ['PONG']);
  const teams = current.teams.map((t) => (t.id === 't1' ? { ...t, score: 55 } : t));
  await publish({ ...current, teams }, revision + 1);
  assert.equal((await team.next('STATE')).quiz.teams[0].score, 55);
});

test('another computer opens the big screen with a code', async () => {
  const desk = await subscribe({ key: HOST_KEY });
  const { screenCode, screenKey } = await desk.next('STATE');
  assert.match(screenCode, /^\d{6}$/);
  const typed = `${screenCode.slice(0, 3)} ${screenCode.slice(3)}`;
  const { body } = await call('POST', '/__qnahut-screen', { code: typed });
  assert.equal(body.screenKey, screenKey);
  const wrong = screenCode === '000000' ? '000001' : '000000';
  assert.equal((await call('POST', '/__qnahut-screen', { code: wrong })).status, 401);
});

test('keys pressed on the big screen reach the desk, and nothing else does', async () => {
  const desk = await subscribe({ key: HOST_KEY });
  const { screenKey } = await desk.next('STATE');
  const screen = await subscribe({ key: screenKey });
  const { body } = await join('1001');
  const team = await subscribe({ key: body.teamKey, teamId: body.teamId });
  await team.next('STATE');
  const heard = [];
  desk.socket.on('message', (raw) => {
    const { type, key } = JSON.parse(raw.toString());
    if (type === 'KEY') heard.push(key);
  });
  team.send({ type: 'KEY', key: 'p' });
  team.send({ type: 'PING', id: 1 });
  await team.next('PONG');
  screen.send({ type: 'KEY', key: 'x' });
  screen.send({ type: 'KEY', key: 'n' });
  await desk.next('KEY');
  assert.deepEqual(heard, ['n']);
});

test('pictures are sent once and asked for again after a restart', async () => {
  const upload = await fetch(`http://${base}/__qnahut-asset/`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/png' },
    body: Buffer.from('0123456789'),
  });
  const { id } = await upload.json();
  const link = `http://${base}/__qnahut-asset/${id}`;
  const part = await fetch(link, { headers: { Range: 'bytes=2-4' } });
  assert.deepEqual([part.status, await part.text()], [206, '234']);
  assert.equal(part.headers.get('content-range'), 'bytes 2-4/10');
  assert.equal((await fetch(link, { headers: { Range: 'bytes=50-' } })).status, 416);

  const desk = await subscribe({ key: HOST_KEY });
  const { quiz: current, revision } = await desk.next('STATE');
  const gone = 'f'.repeat(40);
  const send = (allowMissing) =>
    call(
      'PUT',
      '/__qnahut-quiz/quiz-1',
      {
        quiz: { ...current, logoDataUrl: `/__qnahut-asset/${gone}` },
        baseRevision: revision,
        allowMissing,
      },
      HOST_KEY,
    );
  assert.deepEqual((await send(false)).body.missing, [gone]);
  assert.equal((await send(true)).status, 200);

  fromHostMachine = false;
  const stranger = await fetch(`http://${base}/__qnahut-asset/`, { method: 'POST', body: 'x' });
  assert.equal(stranger.status, 403);
  fromHostMachine = true;
});

test('the desk checks its password without keeping it', async () => {
  const { body } = await call('POST', '/__qnahut-password', { password: 'नमस्ते 1' });
  assert.match(body.hash, /^scrypt\$/);
  const unlock = (password) => call('POST', '/__qnahut-unlock', { password, hash: body.hash });
  assert.equal((await unlock('नमस्ते 1')).status, 200);
  assert.equal((await unlock('nope')).status, 401);
  fromHostMachine = false;
  assert.equal((await unlock('नमस्ते 1')).status, 403);
  fromHostMachine = true;
});

test('guessing the password is limited, even many at once', async () => {
  const statuses = await Promise.all(Array.from({ length: 20 }, () => login('nope')));
  assert.ok(statuses.filter(({ status }) => status === 401).length <= 10);
  assert.equal((await login('secret')).status, 429);
});

test('closing the quiz tells the teams, who keep their place for three minutes', async (t) => {
  let time = Date.now();
  const hub = createHub({ isHostMachine: () => true, now: () => time });
  const other = http.createServer((req, res) => hub.middleware(req, res, () => res.end()));
  hub.attach(other, { heartbeatMs: 30 });
  await new Promise((resolve) => other.listen(0, '127.0.0.1', resolve));
  const usual = base;
  base = `127.0.0.1:${other.address().port}`;
  t.after(() => {
    base = usual;
    other.closeAllConnections();
    other.close();
  });

  await publish(quiz({ buzzerEpoch: 4 }));
  const { body } = await join('1001');
  const credentials = { key: body.teamKey, teamId: body.teamId };
  const team = await subscribe(credentials);
  await team.next('BUZZER');
  assert.equal((await call('DELETE', '/__qnahut-quiz/quiz-1', null, 'b'.repeat(48))).status, 403);
  assert.equal((await call('DELETE', '/__qnahut-quiz/quiz-1', null, HOST_KEY)).status, 200);
  assert.equal((await team.next('ENDED')).waitMs, 180_000);

  // The code still works, and a phone that comes back hears how long is left.
  time += 60_000;
  assert.equal((await join('1002')).status, 200);
  assert.equal((await (await subscribe(credentials)).next('STATE')).waitMs, 120_000);

  // Opened again from an older save: that copy wins, and old presses don't count.
  const again = await call(
    'PUT',
    '/__qnahut-quiz/quiz-1',
    { quiz: quiz({ name: 'Second try' }), baseRevision: 0, fresh: true },
    HOST_KEY,
  );
  assert.deepEqual([again.status, again.body.buzzerEpoch], [200, 5]);
  const back = await team.next('STATE');
  assert.deepEqual([back.quiz.name, back.waitMs], ['Second try', undefined]);

  await call('DELETE', '/__qnahut-quiz/quiz-1', null, HOST_KEY);
  const closed = new Promise((resolve) => team.socket.once('close', resolve));
  time += 181_000;
  assert.equal(await closed, 4005);
  assert.equal((await join('1001')).status, 404);
});
