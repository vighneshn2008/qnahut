import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import WebSocket from 'ws';
import { createHub } from '../server/hub.js';

const HOST_KEY = 'a'.repeat(48);
let server;
let base;
let fromHostMachine = true;
const sockets = [];

const quiz = (overrides = {}) => ({
  id: 'quiz-1',
  name: 'Night',
  hostPassword: 'secret',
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
  for (const secret of ['Canberra', 'Capital?', '1002', 'secret', HOST_KEY]) {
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
  assert.equal(state.quiz.hostPassword, undefined);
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

test('the remote signs in with the password, and guessing is limited', async () => {
  const login = (password) => call('POST', '/__qnahut-login', { password });
  assert.equal((await login('secret')).body.hostKey, HOST_KEY);
  let status;
  for (let attempt = 0; attempt < 11; attempt += 1) status = (await login('nope')).status;
  assert.equal(status, 429);
});
