import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import WebSocket from 'ws';
import { createHub } from '../server/hub.js';

/**
 * The browser's half of the connection, run against the real server through a
 * proxy that can cut the line or, like bad Wi-Fi, go silent without closing it.
 */
const HOST_KEY = 'a'.repeat(48);
const quiz = {
  id: 'quiz-1',
  name: 'Night',
  modes: { buzzer: true },
  questions: [{ id: 'q1' }],
  currentQuestionIndex: 0,
  buzzerEpoch: 3,
  teams: [{ id: 't1', name: 'One', code: '1001', score: 0 }],
};

async function startServer() {
  const hub = createHub();
  const server = http.createServer((req, res) => hub.middleware(req, res, () => res.end()));
  hub.attach(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const call = (method, path, body) =>
    fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers: { Authorization: `Bearer ${HOST_KEY}` },
      body: JSON.stringify(body),
    }).then((response) => response.json());
  await call('PUT', '/__qnahut-quiz/quiz-1', { quiz });
  return { server, port, call };
}

async function startProxy(target) {
  const line = { silent: false, pairs: new Set() };
  const proxy = net.createServer((near) => {
    const far = net.connect(target.port, '127.0.0.1');
    const pair = [near, far];
    line.pairs.add(pair);
    const pass = (from, to) => {
      from.on('data', (data) => !line.silent && to.write(data));
      from.on('error', () => {});
      from.on('close', () => {
        line.pairs.delete(pair);
        if (!line.silent) to.destroy();
      });
    };
    pass(near, far);
    pass(far, near);
  });
  await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));
  line.cut = () => line.pairs.forEach((pair) => pair.forEach((socket) => socket.destroy()));
  return { proxy, line, host: `127.0.0.1:${proxy.address().port}` };
}

const until = async (check, ms = 9000) => {
  const deadline = Date.now() + ms;
  while (!check()) {
    if (Date.now() > deadline) throw new Error('Timed out');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
};

test('a team survives a cut line and silent Wi-Fi, and its press still counts', async (t) => {
  const { server, call, ...target } = await startServer();
  const { proxy, line, host } = await startProxy(target);
  const wake = new EventTarget();
  const { setTimeout, clearTimeout, setInterval, clearInterval } = globalThis;
  globalThis.window = Object.assign(wake, {
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    location: { protocol: 'http:', host },
  });
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
  globalThis.WebSocket = WebSocket;
  const { connectQuiz } = await import('../src/utils/sync.js');

  const { teamKey, teamId } = await call('POST', '/__qnahut-join', { identifier: '1001' });
  let states = 0;
  let order = [];
  const statuses = [];
  const connection = connectQuiz(
    { quizId: 'quiz-1', key: teamKey, teamId },
    {
      onStatus: (online) => statuses.push(online),
      onMessage: (message) => {
        if (message.type === 'STATE') states += 1;
        if (message.type === 'BUZZER') order = message.buzzer.order;
      },
    },
  );
  t.after(() => {
    connection.close();
    line.cut();
    proxy.close();
    server.closeAllConnections();
    server.close();
  });
  await until(() => states === 1);

  // Cut: back within a moment, without a warning on the phone.
  line.cut();
  const cutAt = Date.now();
  await until(() => states === 2);
  assert.ok(Date.now() - cutAt < 1500, 'reconnected quickly');
  assert.deepEqual(statuses, [true, true]);

  // Silent: nothing closes, but waking the phone finds out and the press arrives.
  line.silent = true;
  connection.send({ type: 'BUZZ', epoch: 3 });
  wake.dispatchEvent(new Event('online'));
  await new Promise((resolve) => setTimeout(resolve, 500));
  assert.equal(order.length, 0);
  line.silent = false;
  line.pairs.clear();
  // The old connection stays dead; only a new one gets through.
  await until(() => order.length === 1);
  assert.equal(order[0].teamId, 't1');
});
