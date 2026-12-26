/**
 * The room server, shared by the Vite dev/preview server and the desktop app.
 *
 * Who may do what:
 *  - host   (host key)   reads and writes the whole quiz: the desk.
 *  - remote (remote key) runs the show: next, timer, big screen and scores. It
 *                        can't edit the quiz, and never sees codes or keys.
 *  - screen (screen key) reads the quiz for the projector; cannot write, but hands
 *                        the desk's own few keys on to the desk.
 *  - team   (team key)   reads a trimmed view with no questions, answers, codes
 *                        or password, and may only buzz, submit an answer or pick
 *                        its table.
 *
 * The buzzer lives here, not in any browser, so arrival order and timestamps
 * come from a single clock.
 *
 * Pictures and other media travel by link (assets.js), and a client is only told
 * about a change that alters what it sees, so every message stays small.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { ASSET_PATH, assetIdsIn, createAssetStore } from './assets.js';
import {
  applyAnswer,
  applyBuzz,
  hasPounced,
  isLocked,
  isPouncing,
  isShutOut,
  modesOf,
  pouncePoints,
  pruneBuzzer,
} from './buzzer.js';
import { isThisMachine, localHostAddress } from './network.js';
import { checkPassword, hashPassword, isHashed } from './password.js';
import {
  allPicked,
  canPickTables,
  closeTables,
  openTables,
  pickSquare,
  settleTables,
  tablesFor,
} from './tables.js';

const WEBSOCKET_PATH = '/__qnahut-ws';
const MAX_QUIZ_BYTES = 200 * 1024 * 1024;
const MAX_SMALL_BYTES = 4 * 1024;
const MAX_FAILURES = 10;
const FAILURE_WINDOW_MS = 60_000;
/** A client this far behind gets only the newest state once it catches up. */
const MAX_BACKLOG_BYTES = 256 * 1024;
/** Heartbeats a phone may miss in a row before it counts as gone. */
const MAX_MISSED_BEATS = 2;
/** The desk sends its quiz again when needed, so an unused room can go. */
/** How long a closed quiz keeps its teams and codes, in case it comes back. */
const KEEP_ENDED_MS = 3 * 60_000;
const EMPTY_ROOM_MS = 6 * 60 * 60_000;

/** The letters of the desk, which work on the big screen as well. */
const DESK_KEYS = ['t', 'n', 'p', 'b', 'l', 'pagedown', 'pageup'];

const CLOSE_DENIED = 4003;
const CLOSE_UNKNOWN_QUIZ = 4004;
const CLOSE_QUIZ_OVER = 4005;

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

/** Changes with the password and with "Disconnect phones", which locks old ones out. */
const remoteKeyFor = ({ hostKey, quiz }) =>
  isHashed(quiz.passwordHash)
    ? derive(hostKey, `remote|${quiz.passwordHash}|${Number(quiz.remoteEpoch) || 0}`)
    : null;

/** Six digits to type on another computer that should show the big screen. */
const screenCodeFor = (hostKey) =>
  String(parseInt(derive(hostKey, 'screen-code').slice(0, 12), 16) % 1_000_000).padStart(6, '0');

/** What a phone remote may change. Everything else stays as the desk has it. */
const REMOTE_FIELDS = [
  'currentQuestionIndex',
  'timer',
  'live',
  'savedLive',
  'buzzerEpoch',
  'passed',
  'pounce',
  'projectorView',
  'tables',
  'projectorQuestionRevealed',
  'scoreEvents',
];

function mergeRemote(current, incoming) {
  const scores = new Map((incoming.teams || []).map((team) => [team.id, team.score]));
  const next = { ...current };
  for (const field of REMOTE_FIELDS) {
    if (Object.hasOwn(incoming, field)) next[field] = incoming[field];
  }
  next.teams = current.teams.map((team) =>
    Number.isFinite(scores.get(team.id)) ? { ...team, score: scores.get(team.id) } : team,
  );
  return next;
}

function sendJson(response, status, body) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json');
  response.setHeader('Cache-Control', 'no-store');
  response.end(JSON.stringify(body));
}

function readBody(request, limit) {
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
    request.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

async function readJson(request, limit) {
  const raw = await readBody(request, limit);
  try {
    const body = JSON.parse(raw.toString('utf8'));
    if (!body || typeof body !== 'object') throw new Error();
    return body;
  } catch {
    throw Object.assign(new Error('Invalid request.'), { status: 400 });
  }
}

function buzzerFrom(value, epoch) {
  return {
    epoch,
    order: Array.isArray(value?.order) ? value.order : [],
    answers: value?.answers && typeof value.answers === 'object' ? value.answers : {},
  };
}

export function createHub({
  isHostMachine = isThisMachine,
  now = Date.now,
  localName = () => null,
} = {}) {
  const rooms = new Map();
  const clients = new Set();
  const failures = new Map();
  const assets = createAssetStore({ now });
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

  const countRole = (quizId, role) =>
    [...clients].filter((client) => client.quizId === quizId && client.role === role).length;

  function connectedTeamIds(quizId) {
    const ids = [...clients]
      .filter((client) => client.quizId === quizId && client.role === 'team')
      .map((client) => client.teamId);
    return [...new Set(ids)];
  }

  function quizFor(room, client) {
    if (client.role === 'host') return room.quiz;
    if (client.role === 'screen' || client.role === 'remote') {
      const { passwordHash: _hash, remoteEpoch: _epoch, ...quiz } = room.quiz;
      return {
        ...quiz,
        teams: quiz.teams.map(({ code: _code, email: _email, ...team }) => team),
      };
    }
    const { quiz } = room;
    return {
      id: quiz.id,
      name: quiz.name,
      description: quiz.description,
      logoDataUrl: quiz.logoDataUrl,
      theme: quiz.theme,
      modes: modesOf(quiz),
      questions: [],
      currentQuestionIndex: 0,
      currentIsSlide: Boolean(quiz.questions?.[quiz.currentQuestionIndex]?.isSlide),
      // Some HTML questions, such as Rapid fire, are played out loud.
      buzzersOff: quiz.live?.buzzers === false,
      buzzerEpoch: room.buzzer.epoch,
      // A wrong answer passed this question on, perhaps this team's own.
      isPassed: Boolean(quiz.passed),
      isOut: quiz.passed?.out?.includes(client.teamId) === true,
      // What a pounce is worth, while teams can.
      pouncing: isPouncing(quiz)
        ? pouncePoints(quiz.questions[quiz.currentQuestionIndex], modesOf(quiz))
        : null,
      hasPounced: hasPounced(quiz, client.teamId),
      teams: quiz.teams
        .filter((team) => team.id === client.teamId)
        .map(({ id, name, score, kind, members, photo, look }) => ({
          id,
          name,
          score,
          kind,
          members,
          photo,
          look: look ?? quiz.teams.findIndex((team) => team.id === id),
        })),
      tables: tablesFor(quiz, client.teamId),
    };
  }

  function buzzerForClient(room, client) {
    const { buzzer } = room;
    const locked = isLocked(buzzer, modesOf(room.quiz)) || isShutOut(room.quiz, client.teamId);
    const view = { ...buzzer, locked };
    if (client.role === 'team') {
      view.answers = Object.hasOwn(buzzer.answers, client.teamId)
        ? { [client.teamId]: buzzer.answers[client.teamId] }
        : {};
    }
    return view;
  }

  function send(client, message) {
    if (client.readyState !== 1) return;
    client.send(JSON.stringify({ ...message, serverTime: now() }), () => {
      const room = client.isBehind && rooms.get(client.quizId);
      if (room) sync(room, client);
    });
  }

  /** For a quiz the host has closed: how much longer its teams should wait. */
  const endsIn = (room) =>
    room.endedAt ? { waitMs: Math.max(0, room.endedAt + KEEP_ENDED_MS - now()) } : {};

  /** Sends the state and buzzer, leaving out whichever this client already has. */
  function sync(room, client) {
    if (client.readyState !== 1) return;
    if (client.bufferedAmount > MAX_BACKLOG_BYTES) {
      // A slow phone skips ahead to the newest state instead of falling behind.
      client.isBehind = true;
      return;
    }
    client.isBehind = false;
    const quiz = quizFor(room, client);
    const seen = JSON.stringify(quiz);
    // Desks and remotes also need the revision, to base their next change on.
    const stateId = client.canWrite ? `${room.revision}|${seen}` : seen;
    if (client.sentState !== stateId) {
      client.sentState = stateId;
      const message = { type: 'STATE', revision: room.revision, quiz, ...endsIn(room) };
      if (client.role === 'host') {
        message.screenKey = screenKeyFor(room.hostKey);
        message.screenCode = screenCodeFor(room.hostKey);
      }
      send(client, message);
    }
    const buzzer = buzzerForClient(room, client);
    const buzzerId = JSON.stringify(buzzer);
    if (client.sentBuzzer !== buzzerId) {
      client.sentBuzzer = buzzerId;
      send(client, { type: 'BUZZER', buzzer });
    }
  }

  function eachClient(quizId, callback) {
    for (const client of clients) if (client.quizId === quizId) callback(client);
  }

  function broadcastPresence(quizId) {
    const teamIds = connectedTeamIds(quizId);
    const remotes = countRole(quizId, 'remote');
    const screens = countRole(quizId, 'screen');
    eachClient(quizId, (client) => {
      if (client.role !== 'team') send(client, { type: 'PRESENCE', teamIds, remotes, screens });
    });
  }

  /** Disconnects teams that were removed or got a new code, and remotes locked out. */
  function dropStaleKeys(room) {
    eachClient(room.quiz.id, (client) => {
      if (client.role === 'remote' && !sameSecret(client.key, remoteKeyFor(room))) {
        client.close(CLOSE_DENIED, 'Sign in again');
      }
      if (client.role !== 'team') return;
      const team = room.quiz.teams.find((candidate) => candidate.id === client.teamId);
      if (!team || !sameSecret(client.key, teamKeyFor(room.hostKey, team))) {
        client.close(CLOSE_DENIED, 'Join again');
      }
    });
  }

  /** The server's own change to a quiz, which the desk and the remotes take over. */
  function change(room, quiz) {
    if (quiz === room.quiz) return;
    room.quiz = quiz;
    room.revision += 1;
    eachClient(quiz.id, (client) => sync(room, client));
  }

  function publish(quizId, key, address, body) {
    const { buzzer } = body;
    let { quiz } = body;
    let hostKey = key;
    let isFresh = false;
    const baseRevision = Number(body.baseRevision) || 0;
    if (!quiz || quiz.id !== quizId || !Array.isArray(quiz.teams) || !quiz.modes) {
      return [400, { error: 'Invalid quiz.' }];
    }
    let room = rooms.get(quizId);
    if (room) {
      const role = roleFor(room, key);
      if (role !== 'host' && role !== 'remote') {
        return [403, { error: 'Not the host of this quiz.' }];
      }
      // Opened again from the home page, the desk's copy is the one that counts.
      isFresh = role === 'host' && body.fresh === true;
      if (baseRevision < room.revision && !isFresh) {
        const newer = quizFor(room, { role });
        return [409, { error: 'Out of date.', revision: room.revision, quiz: newer }];
      }
      if (role === 'remote') quiz = mergeRemote(room.quiz, quiz);
      hostKey = room.hostKey;
    } else {
      if (!isHostMachine(address)) {
        return [403, { error: 'A quiz can only be started from the host computer.' }];
      }
      if (!hostKey || hostKey.length < 32) return [403, { error: 'Missing host key.' }];
    }

    // Media the server lost in a restart comes first, or screens show gaps.
    const usedAssets = assetIdsIn(JSON.stringify(quiz));
    const missing = [...usedAssets].filter((id) => !assets.has(id));
    if (missing.length && !body.allowMissing) {
      return [424, { error: 'Media is missing.', missing }];
    }

    // The password itself is never kept, only its hash.
    const { hostPassword: _password, ...content } = quiz;
    const wasEnded = Boolean(room?.endedAt);
    // Presses from before the quiz was opened again must not count.
    const epoch = Math.max(Number(quiz.buzzerEpoch) || 0, isFresh ? room.buzzer.epoch + 1 : 0);
    const nextBuzzer = !room || epoch > room.buzzer.epoch ? buzzerFrom(buzzer, epoch) : room.buzzer;
    room = {
      hostKey,
      quiz: { ...content, buzzerEpoch: nextBuzzer.epoch },
      revision: Math.max(baseRevision, room?.revision || 0) + 1,
      buzzer: pruneBuzzer(nextBuzzer, quiz.teams),
      usedAssets,
      lastUsed: now(),
    };
    rooms.set(quizId, room);
    activeQuizId = quizId;

    dropStaleKeys(room);
    eachClient(quizId, (client) => {
      // Tells everyone who waited that the quiz is back.
      if (wasEnded) client.sentState = null;
      sync(room, client);
    });
    const answer = { revision: room.revision, buzzerEpoch: room.buzzer.epoch };
    // Comes after the answer's own revision, so that the desk takes it over as well.
    change(room, settleTables(room.quiz));
    return [200, answer];
  }

  /** Whether a key may write here: the desk that started a quiz, or this computer. */
  const isTrusted = (key, address) =>
    isHostMachine(address) || [...rooms.values()].some((room) => sameSecret(key, room.hostKey));

  /** The host closed the quiz. Teams hear it, and keep their place for a while. */
  function endQuiz(room) {
    room.endedAt = now();
    eachClient(room.quiz.id, (client) => {
      if (client.role !== 'host') send(client, { type: 'ENDED', ...endsIn(room) });
    });
  }

  function tidy() {
    for (const [id, room] of rooms) {
      if (!room.endedAt || endsIn(room).waitMs > 0) continue;
      rooms.delete(id);
      eachClient(id, (client) => client.close(CLOSE_QUIZ_OVER, 'The quiz is over'));
    }
    for (const [id, room] of rooms) {
      const inUse = [...clients].some((client) => client.quizId === id);
      if (inUse) room.lastUsed = now();
      else if (now() - room.lastUsed > EMPTY_ROOM_MS) rooms.delete(id);
    }
    if (!rooms.has(activeQuizId)) activeQuizId = null;
    assets.clean((id) => [...rooms.values()].some((room) => room.usedAssets.has(id)));
    for (const [address, { since }] of failures) {
      if (now() - since > FAILURE_WINDOW_MS) failures.delete(address);
    }
  }

  async function handle(request, response, pathname) {
    const address = request.socket.remoteAddress;

    if (pathname === '/__qnahut-host') {
      sendJson(response, 200, {
        host: localHostAddress(),
        name: localName(),
        isHost: isHostMachine(address),
      });
      return;
    }

    const authorization = (request.headers.authorization || '').replace(/^Bearer /, '');

    if (pathname.startsWith(ASSET_PATH)) {
      const id = pathname.slice(ASSET_PATH.length);
      if (request.method === 'GET' || request.method === 'HEAD') {
        assets.serve(request, response, id);
        return;
      }
      if (request.method !== 'POST' || !isTrusted(authorization, address)) {
        sendJson(response, 403, { error: 'Not allowed.' });
        return;
      }
      const body = await readBody(request, MAX_QUIZ_BYTES);
      sendJson(response, 200, { id: assets.add(body, request.headers['content-type'] || '') });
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
      if (request.method === 'DELETE') {
        const room = rooms.get(decodeURIComponent(quizMatch[1]));
        const isHost = room && sameSecret(authorization, room.hostKey);
        if (isHost) endQuiz(room);
        sendJson(response, isHost ? 200 : 403, {});
        return;
      }
      if (request.method !== 'PUT') {
        sendJson(response, 405, { error: 'Method not allowed.' });
        return;
      }
      const quizId = decodeURIComponent(quizMatch[1]);
      // Refuse strangers before accepting a potentially large body.
      const existing = rooms.get(quizId);
      if (existing ? !roleFor(existing, authorization) : !isHostMachine(address)) {
        sendJson(response, 403, { error: 'Not the host of this quiz.' });
        return;
      }
      const body = await readJson(request, MAX_QUIZ_BYTES);
      sendJson(response, ...publish(quizId, authorization, address, body));
      return;
    }

    if (request.method !== 'POST') {
      sendJson(response, 405, { error: 'Method not allowed.' });
      return;
    }
    const body = await readJson(request, MAX_SMALL_BYTES);
    if (tooManyFailures(address)) {
      sendJson(response, 429, { error: 'Too many attempts. Wait a minute and try again.' });
      return;
    }

    // The desk sets and checks its password here, so only the hash is ever saved.
    if (pathname === '/__qnahut-password' || pathname === '/__qnahut-unlock') {
      const password = typeof body.password === 'string' ? body.password : '';
      if (!isHostMachine(address)) {
        sendJson(response, 403, { error: 'Do this on the quiz computer.' });
      } else if (pathname === '/__qnahut-password') {
        if (!password.trim()) sendJson(response, 400, { error: 'Type a password.' });
        else sendJson(response, 200, { hash: await hashPassword(password) });
      } else if (await checkPassword(password, body.hash)) {
        sendJson(response, 200, { ok: true });
      } else {
        recordFailure(address);
        sendJson(response, 401, { error: 'That password is incorrect.' });
      }
      return;
    }

    const quizId = body.quizId || activeQuizId;
    const room = rooms.get(quizId);
    if (!room) {
      sendJson(response, 404, { error: 'No quiz is running.' });
      return;
    }

    if (pathname === '/__qnahut-login') {
      // Counted before the slow check, so many guesses at once can't slip past.
      recordFailure(address);
      if (!isHashed(room.quiz.passwordHash)) {
        sendJson(response, 403, { error: 'Set a host password on the quiz computer first.' });
      } else if (await checkPassword(body.password, room.quiz.passwordHash)) {
        failures.delete(address);
        sendJson(response, 200, { quizId, remoteKey: remoteKeyFor(room) });
      } else {
        sendJson(response, 401, { error: 'Incorrect password.' });
      }
      return;
    }

    if (pathname === '/__qnahut-screen') {
      const code = String(body.code || '').replace(/\D/g, '');
      if (!sameSecret(code, screenCodeFor(room.hostKey))) {
        recordFailure(address);
        sendJson(response, 401, { error: "That code isn't right." });
        return;
      }
      sendJson(response, 200, { quizId, screenKey: screenKeyFor(room.hostKey) });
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

  /** Connect-style middleware; calls `next` for anything that isn't ours. */
  function middleware(request, response, next) {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (
      !/^\/__qnahut-(host$|active$|login$|join$|screen$|password$|unlock$|quiz\/|asset\/)/.test(
        pathname,
      )
    ) {
      next();
      return;
    }
    handle(request, response, pathname).catch((error) => {
      if (!response.headersSent) {
        sendJson(response, error.status || 400, { error: error.message || 'Invalid request.' });
      }
    });
  }

  function roleFor(room, key) {
    if (sameSecret(key, room.hostKey)) return 'host';
    if (sameSecret(key, remoteKeyFor(room))) return 'remote';
    if (sameSecret(key, screenKeyFor(room.hostKey))) return 'screen';
    return null;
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
    } else {
      role = roleFor(room, key);
    }
    if (!role) {
      client.close(CLOSE_DENIED, 'Access denied');
      return;
    }
    Object.assign(client, {
      role,
      key,
      canWrite: role === 'host' || role === 'remote',
      teamId: teamId || null,
      quizId: message.quizId,
      sentState: null,
      sentBuzzer: null,
    });
    sync(room, client);
    broadcastPresence(message.quizId);
  }

  /** A big screen has introduced every team, so now they can pick their tables. */
  function introsDone(client) {
    const room = rooms.get(client.quizId);
    if (!room || room.endedAt || client.role !== 'screen') return;
    if (canPickTables(room.quiz, connectedTeamIds(client.quizId)))
      change(room, openTables(room.quiz));
  }

  function pickTable(client, square) {
    const room = rooms.get(client.quizId);
    if (!room || room.endedAt || client.role !== 'team') return;
    const next = pickSquare(room.quiz, client.teamId, square);
    if (next === room.quiz) return;
    change(room, allPicked(next, connectedTeamIds(client.quizId)) ? closeTables(next) : next);
  }

  function teamInput(client, message) {
    const room = rooms.get(client.quizId);
    // A buzzer without a screen takes any square.
    if (message.type === 'BUZZ' && room?.quiz.tables?.isOpen) {
      pickTable(client);
      return;
    }
    // `epoch` stops a press from the previous question counting for this one.
    if (!room || room.endedAt || client.role !== 'team' || message.epoch !== room.buzzer.epoch)
      return;
    const next =
      message.type === 'BUZZ'
        ? applyBuzz(room.buzzer, room.quiz, client.teamId, now())
        : applyAnswer(room.buzzer, room.quiz, client.teamId, message.text, now());
    if (next === room.buzzer) return;
    room.buzzer = next;
    eachClient(client.quizId, (other) => sync(room, other));
  }

  /** Hands a key pressed on a big screen to the desk, and only to the newest of them. */
  function screenKey(client, { key }) {
    if (client.role !== 'screen' || !DESK_KEYS.includes(key)) return;
    const desk = [...clients].findLast(
      ({ role, quizId }) => role === 'host' && quizId === client.quizId,
    );
    if (desk) send(desk, { type: 'KEY', key });
  }

  /** Serves the WebSocket channel on an existing HTTP server. */
  function attach(httpServer, { heartbeatMs = 10_000 } = {}) {
    if (!httpServer) return;
    const websocketServer = new WebSocketServer({ noServer: true, maxPayload: MAX_SMALL_BYTES });

    websocketServer.on('connection', (client) => {
      clients.add(client);
      client.missedBeats = 0;
      client.on('pong', () => {
        client.missedBeats = 0;
      });
      client.on('error', () => client.terminate());
      client.on('message', (raw) => {
        client.missedBeats = 0;
        try {
          const message = JSON.parse(raw.toString());
          // Browsers can't see WebSocket pings, so they send their own.
          if (message.type === 'PING') send(client, { type: 'PONG', id: message.id });
          else if (message.type === 'SUBSCRIBE') subscribe(client, message);
          else if (message.type === 'KEY') screenKey(client, message);
          else if (message.type === 'INTROS_DONE') introsDone(client);
          else if (message.type === 'PICK') pickTable(client, Number(message.square));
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
        if (client.missedBeats >= MAX_MISSED_BEATS) {
          client.terminate();
          continue;
        }
        client.missedBeats += 1;
        client.ping();
      }
      tidy();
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
