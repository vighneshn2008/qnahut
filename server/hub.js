/**
 * The room server, shared by the Vite dev/preview server and the desktop app.
 *
 * Who may do what:
 *  - host   (host key)   reads and writes the whole quiz. The dashboard and the
 *                        phone remote are hosts.
 *  - screen (screen key) reads the quiz for the projector; cannot write.
 *  - team   (team key)   reads a trimmed view with no questions, answers, codes
 *                        or password, and may only buzz or submit an answer.
 *
 * The buzzer lives here, not in any browser, so arrival order and timestamps
 * come from a single clock.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { applyAnswer, applyBuzz, isLocked, pruneBuzzer } from './buzzer.js';
import { isThisMachine, localHostAddress } from './network.js';

const WEBSOCKET_PATH = '/__qnahut-ws';
const MAX_QUIZ_BYTES = 200 * 1024 * 1024;
const MAX_SMALL_BYTES = 4 * 1024;
const MAX_FAILURES = 10;
const FAILURE_WINDOW_MS = 60_000;

const CLOSE_DENIED = 4003;
const CLOSE_UNKNOWN_QUIZ = 4004;

function sameSecret(a, b) {
  const left = Buffer.from(String(a ?? ''));
  const right = Buffer.from(String(b ?? ''));
  return left.length > 0 && left.length === right.length && timingSafeEqual(left, right);
}

function derive(hostKey, label) {
  return createHmac('sha256', hostKey).update(label).digest('hex');
}

const screenKeyFor = (hostKey) => derive(hostKey, 'screen');
const teamKeyFor = (hostKey, team) => derive(hostKey, `team|${team.id}|${team.code}`);

function sendJson(response, status, body) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json');
  response.setHeader('Cache-Control', 'no-store');
  response.end(JSON.stringify(body));
}

function readJson(request, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('Request is too large.'), { status: 413 }));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('error', reject);
    request.on('end', () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!body || typeof body !== 'object') throw new Error();
        resolve(body);
      } catch {
        reject(Object.assign(new Error('Invalid request.'), { status: 400 }));
      }
    });
  });
}

function buzzerFrom(value, epoch) {
  return {
    epoch,
    order: Array.isArray(value?.order) ? value.order : [],
    answers: value?.answers && typeof value.answers === 'object' ? value.answers : {},
  };
}

export function createHub({ isHostMachine = isThisMachine, now = Date.now } = {}) {
  const rooms = new Map();
  const clients = new Set();
  const failures = new Map();
  let activeQuizId = null;

  function tooManyFailures(address) {
    const entry = failures.get(address);
    if (!entry || now() - entry.since > FAILURE_WINDOW_MS) return false;
    return entry.count >= MAX_FAILURES;
  }

  function recordFailure(address) {
    const entry = failures.get(address);
    if (!entry || now() - entry.since > FAILURE_WINDOW_MS) {
      failures.set(address, { since: now(), count: 1 });
    } else {
      entry.count += 1;
    }
  }

  function connectedTeamIds(quizId) {
    const ids = [...clients]
      .filter((client) => client.quizId === quizId && client.role === 'team')
      .map((client) => client.teamId);
    return [...new Set(ids)];
  }

  function quizFor(room, client) {
    if (client.role === 'host') return room.quiz;
    if (client.role === 'screen') {
      const { hostPassword: _password, ...quiz } = room.quiz;
      return quiz;
    }
    const { quiz } = room;
    return {
      id: quiz.id,
      name: quiz.name,
      description: quiz.description,
      logoDataUrl: quiz.logoDataUrl,
      theme: quiz.theme,
      modes: quiz.modes,
      questions: [],
      currentQuestionIndex: 0,
      currentIsSlide: Boolean(quiz.questions?.[quiz.currentQuestionIndex]?.isSlide),
      // Some HTML questions, such as Rapid fire, are played out loud.
      buzzersOff: quiz.live?.buzzers === false,
      buzzerEpoch: room.buzzer.epoch,
      teams: quiz.teams
        .filter((team) => team.id === client.teamId)
        .map(({ id, name, score, kind, members, photo }) => ({
          id,
          name,
          score,
          kind,
          members,
          photo,
          look: quiz.teams.findIndex((team) => team.id === id),
        })),
    };
  }

  function buzzerForClient(room, client) {
    const { buzzer } = room;
    const view = { ...buzzer, locked: isLocked(buzzer, room.quiz.modes) };
    if (client.role === 'team') {
      view.answers = Object.hasOwn(buzzer.answers, client.teamId)
        ? { [client.teamId]: buzzer.answers[client.teamId] }
        : {};
    }
    return view;
  }

  function send(client, message) {
    if (client.readyState === 1) client.send(JSON.stringify({ ...message, serverTime: now() }));
  }

  function sendState(room, client) {
    const message = { type: 'STATE', revision: room.revision, quiz: quizFor(room, client) };
    if (client.role === 'host') message.screenKey = screenKeyFor(room.hostKey);
    send(client, message);
  }

  function sendBuzzer(room, client) {
    send(client, { type: 'BUZZER', buzzer: buzzerForClient(room, client) });
  }

  function eachClient(quizId, callback) {
    for (const client of clients) if (client.quizId === quizId) callback(client);
  }

  function broadcastPresence(quizId) {
    const teamIds = connectedTeamIds(quizId);
    eachClient(quizId, (client) => {
      if (client.role !== 'team') send(client, { type: 'PRESENCE', teamIds });
    });
  }

  /** Disconnects teams whose key no longer matches (removed, or code changed). */
  function dropStaleTeams(room) {
    eachClient(room.quiz.id, (client) => {
      if (client.role !== 'team') return;
      const team = room.quiz.teams.find((candidate) => candidate.id === client.teamId);
      if (!team || !sameSecret(client.key, teamKeyFor(room.hostKey, team))) {
        client.close(CLOSE_DENIED, 'Join again');
      }
    });
  }

  function publish(quizId, hostKey, address, body) {
    const { quiz, buzzer } = body;
    const baseRevision = Number(body.baseRevision) || 0;
    if (!quiz || quiz.id !== quizId || !Array.isArray(quiz.teams) || !quiz.modes) {
      return [400, { error: 'Invalid quiz.' }];
    }
    let room = rooms.get(quizId);
    if (room) {
      if (!sameSecret(hostKey, room.hostKey)) return [403, { error: 'Not the host of this quiz.' }];
      if (baseRevision < room.revision) {
        return [409, { error: 'Out of date.', revision: room.revision, quiz: room.quiz }];
      }
    } else {
      if (!isHostMachine(address)) {
        return [403, { error: 'A quiz can only be started from the host computer.' }];
      }
      if (!hostKey || hostKey.length < 32) return [403, { error: 'Missing host key.' }];
    }

    const epoch = Number(quiz.buzzerEpoch) || 0;
    const nextBuzzer = !room || epoch > room.buzzer.epoch ? buzzerFrom(buzzer, epoch) : room.buzzer;
    room = {
      hostKey,
      quiz: { ...quiz, buzzerEpoch: nextBuzzer.epoch },
      revision: Math.max(baseRevision, room?.revision || 0) + 1,
      buzzer: pruneBuzzer(nextBuzzer, quiz.teams),
    };
    rooms.set(quizId, room);
    activeQuizId = quizId;

    dropStaleTeams(room);
    eachClient(quizId, (client) => {
      sendState(room, client);
      sendBuzzer(room, client);
    });
    return [200, { revision: room.revision, screenKey: screenKeyFor(hostKey) }];
  }

  async function handle(request, response, pathname) {
    const address = request.socket.remoteAddress;

    if (pathname === '/__qnahut-host') {
      sendJson(response, 200, { host: localHostAddress() });
      return;
    }

    if (pathname === '/__qnahut-active') {
      const room = rooms.get(activeQuizId);
      if (!room) sendJson(response, 404, { error: 'No quiz is running.' });
      else sendJson(response, 200, { id: activeQuizId, name: room.quiz.name });
      return;
    }

    const quizMatch = pathname.match(/^\/__qnahut-quiz\/([^/]+)$/);
    if (quizMatch) {
      if (request.method !== 'PUT') {
        sendJson(response, 405, { error: 'Method not allowed.' });
        return;
      }
      const hostKey = (request.headers.authorization || '').replace(/^Bearer /, '');
      const quizId = decodeURIComponent(quizMatch[1]);
      // Refuse strangers before accepting a potentially large body.
      const existing = rooms.get(quizId);
      if (existing ? !sameSecret(hostKey, existing.hostKey) : !isHostMachine(address)) {
        sendJson(response, 403, { error: 'Not the host of this quiz.' });
        return;
      }
      const body = await readJson(request, MAX_QUIZ_BYTES);
      sendJson(response, ...publish(quizId, hostKey, address, body));
      return;
    }

    if (pathname === '/__qnahut-login' || pathname === '/__qnahut-join') {
      if (request.method !== 'POST') {
        sendJson(response, 405, { error: 'Method not allowed.' });
        return;
      }
      const body = await readJson(request, MAX_SMALL_BYTES);
      if (tooManyFailures(address)) {
        sendJson(response, 429, { error: 'Too many attempts. Wait a minute and try again.' });
        return;
      }
      const quizId = body.quizId || activeQuizId;
      const room = rooms.get(quizId);
      if (!room) {
        sendJson(response, 404, { error: 'No quiz is running.' });
        return;
      }

      if (pathname === '/__qnahut-login') {
        if (!room.quiz.hostPassword || !sameSecret(body.password, room.quiz.hostPassword)) {
          recordFailure(address);
          sendJson(response, 401, { error: 'Incorrect password.' });
          return;
        }
        sendJson(response, 200, { quizId, hostKey: room.hostKey });
        return;
      }

      const identifier = String(body.identifier || '')
        .trim()
        .toLowerCase();
      const team = room.quiz.teams.find((candidate) => {
        const code = String(candidate.code || '').trim();
        const email = String(candidate.email || '')
          .trim()
          .toLowerCase();
        return identifier && (code === identifier || email === identifier);
      });
      if (!team) {
        recordFailure(address);
        sendJson(response, 401, { error: "That code or email doesn't match a team." });
        return;
      }
      sendJson(response, 200, { quizId, teamId: team.id, teamKey: teamKeyFor(room.hostKey, team) });
    }
  }

  /** Connect-style middleware; calls `next` for anything that isn't ours. */
  function middleware(request, response, next) {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (!/^\/__qnahut-(host|active|login|join|quiz\/)/.test(pathname)) {
      next();
      return;
    }
    handle(request, response, pathname).catch((error) => {
      if (!response.headersSent) {
        sendJson(response, error.status || 400, { error: error.message || 'Invalid request.' });
      }
    });
  }

  function subscribe(client, message) {
    const room = rooms.get(message.quizId);
    if (!room) {
      client.close(CLOSE_UNKNOWN_QUIZ, 'Quiz not running');
      return;
    }
    const { key, teamId } = message;
    let role = null;
    if (teamId) {
      const team = room.quiz.teams.find((candidate) => candidate.id === teamId);
      if (team && sameSecret(key, teamKeyFor(room.hostKey, team))) role = 'team';
    } else if (sameSecret(key, room.hostKey)) {
      role = 'host';
    } else if (sameSecret(key, screenKeyFor(room.hostKey))) {
      role = 'screen';
    }
    if (!role) {
      client.close(CLOSE_DENIED, 'Access denied');
      return;
    }
    Object.assign(client, { role, key, teamId: teamId || null, quizId: message.quizId });
    sendState(room, client);
    sendBuzzer(room, client);
    broadcastPresence(message.quizId);
  }

  function teamInput(client, message) {
    const room = rooms.get(client.quizId);
    // `epoch` stops a press from the previous question counting for this one.
    if (!room || client.role !== 'team' || message.epoch !== room.buzzer.epoch) return;
    const next =
      message.type === 'BUZZ'
        ? applyBuzz(room.buzzer, room.quiz, client.teamId, now())
        : applyAnswer(room.buzzer, room.quiz, client.teamId, message.text, now());
    if (next === room.buzzer) return;
    room.buzzer = next;
    eachClient(client.quizId, (other) => sendBuzzer(room, other));
  }

  /** Serves the WebSocket channel on an existing HTTP server. */
  function attach(httpServer, { heartbeatMs = 15_000 } = {}) {
    if (!httpServer) return;
    const websocketServer = new WebSocketServer({ noServer: true, maxPayload: MAX_SMALL_BYTES });

    websocketServer.on('connection', (client) => {
      clients.add(client);
      client.isAlive = true;
      client.on('pong', () => {
        client.isAlive = true;
      });
      client.on('error', () => client.terminate());
      client.on('message', (raw) => {
        try {
          const message = JSON.parse(raw.toString());
          if (message.type === 'SUBSCRIBE') subscribe(client, message);
          else if (message.type === 'BUZZ' || message.type === 'ANSWER') teamInput(client, message);
        } catch {
          client.close(1003, 'Invalid message');
        }
      });
      client.on('close', () => {
        clients.delete(client);
        if (client.quizId) broadcastPresence(client.quizId);
      });
    });

    // Phones that sleep or leave the Wi-Fi never send a close frame.
    const heartbeat = setInterval(() => {
      for (const client of websocketServer.clients) {
        if (!client.isAlive) client.terminate();
        else {
          client.isAlive = false;
          client.ping();
        }
      }
    }, heartbeatMs);
    heartbeat.unref?.();
    httpServer.on('close', () => clearInterval(heartbeat));

    httpServer.on('upgrade', (request, socket, head) => {
      const { pathname } = new URL(request.url, 'http://localhost');
      if (pathname !== WEBSOCKET_PATH) return;
      websocketServer.handleUpgrade(request, socket, head, (client) => {
        websocketServer.emit('connection', client, request);
      });
    });
  }

  return { middleware, attach };
}
