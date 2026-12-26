/** Everything the browser needs to talk to the room server (server/hub.js). */

const WEBSOCKET_PATH = '/__qnahut-ws';
const HOST_KEY_PREFIX = 'qnahut:host-key:';
const REMOTE_KEY_PREFIX = 'qnahut:remote-key:';
const SCREEN_KEY_PREFIX = 'qnahut:screen-key:';
const TEAM_SESSION_KEY = 'qnahut:team-session';
const CLOSE_DENIED = 4003;
const CLOSE_UNKNOWN_QUIZ = 4004;
const CLOSE_QUIZ_OVER = 4005;

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Without storage the current tab still works until it is closed.
  }
}

/* ---- Keys and sessions --------------------------------------------------- */

const memoryKeys = new Map();

export function getHostKey(quizId) {
  return memoryKeys.get(quizId) || read(`${HOST_KEY_PREFIX}${quizId}`);
}

export function setHostKey(quizId, key) {
  memoryKeys.set(quizId, key);
  write(`${HOST_KEY_PREFIX}${quizId}`, key);
}

/** The secret that makes this browser the host of a quiz. */
export function ensureHostKey(quizId) {
  const existing = getHostKey(quizId);
  if (existing) return existing;
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const key = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  setHostKey(quizId, key);
  return key;
}

/** What a phone gets for the host password. It can run the show, not edit the quiz. */
export const getRemoteKey = (quizId) => read(`${REMOTE_KEY_PREFIX}${quizId}`);
export const setRemoteKey = (quizId, key) => write(`${REMOTE_KEY_PREFIX}${quizId}`, key);

export const getScreenKey = (quizId) => read(`${SCREEN_KEY_PREFIX}${quizId}`);
export const setScreenKey = (quizId, key) => write(`${SCREEN_KEY_PREFIX}${quizId}`, key);

export function loadTeamSession() {
  try {
    const session = JSON.parse(read(TEAM_SESSION_KEY));
    return session?.quizId && session.teamId && session.teamKey ? session : null;
  } catch {
    return null;
  }
}

export function saveTeamSession(session) {
  write(TEAM_SESSION_KEY, session ? JSON.stringify(session) : null);
}

/* ---- Clock --------------------------------------------------------------- */

let clockOffset = 0;
let samples = [];

/** The server's time, so a phone with a wrong clock still shows the right countdown. */
export const serverNow = () => Date.now() + clockOffset;

/** The fastest of the last few replies is the least delayed, so the most exact. */
function noteServerTime(serverTime, sentAt) {
  if (!Number.isFinite(serverTime)) return;
  if (sentAt) {
    const now = Date.now();
    const offset = serverTime - (sentAt + now) / 2;
    samples = [...samples.slice(-7), { offset, delay: now - sentAt }];
    clockOffset = samples.reduce((best, next) => (next.delay < best.delay ? next : best)).offset;
  } else if (samples.length === 0) {
    clockOffset = serverTime - Date.now();
  }
}

/* ---- HTTP ---------------------------------------------------------------- */

const SHORT_WAIT_MS = 12_000;

async function requestJson(url, { timeout = SHORT_WAIT_MS, ...options } = {}) {
  let response;
  let body;
  // Without a limit, one lost reply would hold up everything after it.
  const abort = new AbortController();
  const timer = window.setTimeout(() => abort.abort(), timeout);
  try {
    response = await fetch(url, { ...options, signal: abort.signal });
    body = await response.json().catch(() => ({}));
  } catch {
    throw new Error("Can't reach the quiz server. Check the Wi-Fi connection.");
  } finally {
    window.clearTimeout(timer);
  }
  if (!response.ok) {
    throw Object.assign(new Error(body.error || `Request failed (${response.status}).`), {
      status: response.status,
      body,
    });
  }
  return body;
}

const postJson = (url, payload) =>
  requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

export const joinQuiz = (quizId, identifier) => postJson('/__qnahut-join', { quizId, identifier });

export const loginAsHost = (quizId, password) => postJson('/__qnahut-login', { quizId, password });

/** Trades the six digits on the desk for a key that shows the big screen. */
export const connectScreen = (code) => postJson('/__qnahut-screen', { code });

/** Both only work on the quiz computer. The password itself is never stored. */
export const hashPassword = (password) =>
  postJson('/__qnahut-password', { password }).then(({ hash }) => hash);
export const checkPassword = (password, hash) => postJson('/__qnahut-unlock', { password, hash });

/** Tells the teams that the quiz was closed. Closing never waits long for this. */
export const endQuiz = (quizId) =>
  requestJson(`/__qnahut-quiz/${encodeURIComponent(quizId)}`, {
    method: 'DELETE',
    timeout: 1500,
    headers: { Authorization: `Bearer ${getHostKey(quizId)}` },
  }).catch(() => {});

export const fetchServerInfo = () => requestJson('/__qnahut-host').catch(() => null);

/** Hands a file to the server and returns its id. */
export const uploadAsset = (blob, key) =>
  requestJson('/__qnahut-asset/', {
    method: 'POST',
    timeout: 5 * 60_000,
    headers: {
      'Content-Type': blob.type || 'application/octet-stream',
      ...(key && { Authorization: `Bearer ${key}` }),
    },
    body: blob,
  }).then(({ id }) => id);

export const fetchActiveQuiz = () => requestJson('/__qnahut-active').catch(() => null);

/**
 * Sends the host's changes to the server one at a time, always the newest.
 * The server rejects a write based on an older revision than its own, so a
 * stale tab cannot silently undo what the phone remote just did.
 */
export function createPublisher({ getKey, sendMedia, onAccepted, onConflict, onError }) {
  let pending = null;
  let attempts = 0;
  let busy = false;
  let retryTimer = null;
  let knownRevision = 0;

  async function flush() {
    if (busy || !pending) return;
    busy = true;
    const { quiz, buzzer, allowMissing, mark } = pending;
    const { fresh } = pending;
    pending = null;
    let retryIn = 0;
    try {
      const body = await requestJson(`/__qnahut-quiz/${encodeURIComponent(quiz.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getKey(quiz.id)}`,
        },
        body: JSON.stringify({
          quiz,
          buzzer,
          allowMissing,
          fresh,
          baseRevision: Math.max(knownRevision, quiz.syncRevision || 0),
        }),
      });
      knownRevision = body.revision;
      attempts = 0;
      onAccepted(quiz.id, body, mark);
    } catch (error) {
      if (error.status === 409) {
        pending = null;
        knownRevision = error.body.revision;
        onConflict(error.body);
      } else if (error.status === 424) {
        // The server was restarted and lost its pictures. Whatever this browser
        // doesn't have either can't hold up the quiz.
        await sendMedia(error.body.missing).catch(() => {});
        pending = { ...(pending || { quiz, buzzer, mark }), fresh };
        pending.allowMissing = true;
      } else {
        // Network trouble is worth retrying; a refusal is not.
        const canRetry = !error.status || error.status >= 500;
        if (canRetry) {
          pending = { ...(pending || { quiz, buzzer, mark }), fresh };
          retryIn = Math.min(4000, 400 * 2 ** attempts);
          attempts += 1;
        }
        // One lost request mends itself before anyone needs to know.
        if (!canRetry || attempts > 2) onError(error);
      }
    }
    busy = false;
    if (retryIn) retryTimer = window.setTimeout(flush, retryIn);
    else flush();
  }

  return {
    /**
     * `fresh` replaces whatever the server still has from an earlier opening. `mark`
     * comes back once the server has this quiz.
     */
    publish(quiz, buzzer, { fresh = false, mark = 0 } = {}) {
      // A different quiz starts its own revision history.
      if (pending?.quiz.id !== quiz.id && !busy) knownRevision = 0;
      pending = { quiz, buzzer, mark, fresh: fresh || pending?.fresh === true };
      window.clearTimeout(retryTimer);
      flush();
    },
    isBusy: () => busy || Boolean(pending),
    reset() {
      pending = null;
      knownRevision = 0;
      window.clearTimeout(retryTimer);
    },
  };
}

/* ---- WebSocket ----------------------------------------------------------- */

const PING_EVERY_MS = 4000;
const REPLY_WITHIN_MS = 5000;
/** A short dropout is over before anyone needs a warning. */
const QUIET_DROP_MS = 1500;
/** A press this old, held back by a dropout, no longer means "me first". */
const PRESS_LIFETIME_MS = 6000;

/**
 * A subscription that stays connected until closed or refused.
 *
 * Browsers can take minutes to notice that Wi-Fi is gone, so this sends its own
 * pings and starts over when a reply is late, when the phone wakes up, and when
 * the network returns. A press lost on the way is sent again.
 */
export function connectQuiz(
  { quizId, key, teamId },
  { onMessage, onDenied, onStatus, onUnknownQuiz, onEnded, onOver },
) {
  let socket = null;
  let isReady = false;
  let closed = false;
  let attempts = 0;
  let retryTimer;
  let replyTimer;
  let statusTimer;
  let pingId = 0;
  let pingSentAt = 0;
  let unconfirmed = null;
  let overTimer;
  let isEnded = false;

  /** The host closed the quiz. Keeps trying in case it is only a restart. */
  function noteEnd(waitMs) {
    window.clearTimeout(overTimer);
    if (waitMs === undefined) {
      if (isEnded) onEnded?.(null);
      isEnded = false;
      return;
    }
    isEnded = true;
    onEnded?.(Date.now() + waitMs);
    // The server may be gone by then, so this side keeps the time as well.
    overTimer = window.setTimeout(finish, waitMs);
  }

  function finish() {
    if (closed) return;
    stop();
    onOver?.();
  }

  function setReady(ready) {
    if (ready === isReady) return;
    isReady = ready;
    window.clearTimeout(statusTimer);
    if (ready) onStatus?.(true);
    else statusTimer = window.setTimeout(() => onStatus?.(false), QUIET_DROP_MS);
  }

  /** Leaves this socket at once; a dead one may never report that it closed. */
  function drop(retryIn = Math.min(3000, 250 * 2 ** attempts) * (0.75 + Math.random() / 2)) {
    const old = socket;
    socket = null;
    old?.close();
    window.clearTimeout(replyTimer);
    window.clearTimeout(retryTimer);
    setReady(false);
    if (closed) return;
    attempts += 1;
    retryTimer = window.setTimeout(connect, retryIn);
  }

  function expectReply(within) {
    window.clearTimeout(replyTimer);
    replyTimer = window.setTimeout(() => drop(0), within);
  }

  function ping(within = REPLY_WITHIN_MS) {
    if (socket?.readyState !== WebSocket.OPEN) return;
    pingId += 1;
    pingSentAt = Date.now();
    socket.send(JSON.stringify({ type: 'PING', id: pingId }));
    expectReply(within);
  }

  function resendPress(message) {
    if (!unconfirmed) return;
    const { input, at } = unconfirmed;
    const { epoch, order } = message.buzzer;
    const isIn = order.some((entry) => entry.teamId === teamId);
    const isLate = input.type === 'BUZZ' && Date.now() - at > PRESS_LIFETIME_MS;
    const isKnown = input.type === 'BUZZ' ? isIn : message.buzzer.answers[teamId] !== undefined;
    if (epoch !== input.epoch || isKnown || isLate) unconfirmed = null;
    else if (!unconfirmed.sentOn || unconfirmed.sentOn !== socket) {
      unconfirmed.sentOn = socket;
      socket.send(JSON.stringify(input));
    }
  }

  function receive(event) {
    window.clearTimeout(replyTimer);
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return; // not one of ours
    }
    if (message.type === 'PONG') {
      noteServerTime(message.serverTime, message.id === pingId ? pingSentAt : 0);
      return;
    }
    noteServerTime(message.serverTime);
    if (message.type === 'ENDED') noteEnd(message.waitMs);
    if (message.type === 'STATE') {
      noteEnd(message.waitMs);
      if (!isReady) ping();
      attempts = 0;
      setReady(true);
    }
    if (message.type === 'BUZZER') resendPress(message);
    onMessage(message);
  }

  function connect() {
    window.clearTimeout(retryTimer);
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const current = new WebSocket(`${protocol}//${window.location.host}${WEBSOCKET_PATH}`);
    socket = current;
    expectReply(REPLY_WITHIN_MS);
    current.addEventListener('open', () => {
      if (current === socket) {
        current.send(JSON.stringify({ type: 'SUBSCRIBE', quizId, key, teamId }));
      }
    });
    current.addEventListener('message', (event) => {
      if (current === socket) receive(event);
    });
    current.addEventListener('close', (event) => {
      if (current !== socket) return;
      if (event.code === CLOSE_DENIED) {
        stop();
        onStatus?.(false);
        onDenied?.();
        return;
      }
      if (event.code === CLOSE_QUIZ_OVER) {
        finish();
        return;
      }
      if (event.code === CLOSE_UNKNOWN_QUIZ) onUnknownQuiz?.();
      drop();
    });
  }

  /** The phone woke up or the network changed, so find out now, not in 5 seconds. */
  function check() {
    if (closed || document.hidden) return;
    if (socket?.readyState === WebSocket.OPEN) ping(2000);
    else if (socket?.readyState !== WebSocket.CONNECTING) {
      attempts = 0;
      connect();
    }
  }

  const pingTimer = window.setInterval(() => ping(), PING_EVERY_MS);
  const wakeEvents = [
    [document, 'visibilitychange'],
    [window, 'online'],
    [window, 'pageshow'],
  ];
  wakeEvents.forEach(([target, name]) => target.addEventListener(name, check));

  function stop() {
    if (closed) return;
    closed = true;
    window.clearInterval(pingTimer);
    window.clearTimeout(overTimer);
    window.clearTimeout(statusTimer);
    wakeEvents.forEach(([target, name]) => target.removeEventListener(name, check));
    drop();
    window.clearTimeout(statusTimer);
  }

  connect();
  return {
    /** Sends a press or an answer, now or as soon as the connection is back. */
    send(input) {
      const canSend = isReady && socket?.readyState === WebSocket.OPEN;
      unconfirmed = { input, at: Date.now(), sentOn: canSend ? socket : null };
      if (canSend) socket.send(JSON.stringify(input));
    },
    /** Sends something that only counts now, and is not worth repeating later. */
    tell(input) {
      if (isReady && socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(input));
    },
    close: stop,
  };
}

/* ---- Links --------------------------------------------------------------- */

/** Builds the URL for a pop-out projector window for the given quiz. */
export function buildProjectorUrl(quizId) {
  const url = new URL(window.location.origin);
  url.searchParams.set('view', 'projector');
  url.searchParams.set('quiz', quizId);
  const key = getScreenKey(quizId);
  if (key) url.searchParams.set('key', key);
  return url.toString();
}

/** Opens the big screen in its own window. The desktop app puts it on the projector. */
export function openBigScreen(quizId) {
  window.open(
    buildProjectorUrl(quizId),
    '_blank',
    'width=1440,height=900,minWidth=960,minHeight=640,resizable=yes,scrollbars=no',
  );
}

/** A code that was scanned as part of the link. */
export const readLinkCode = () =>
  new URLSearchParams(window.location.hash.slice(1)).get('code') || '';

/** Takes a used code out of the address bar, so it isn't shown or shared. */
export function clearLinkCode() {
  const { pathname, search } = window.location;
  window.history.replaceState({}, '', `${pathname}${search}`);
}

export function readDeepLink() {
  const params = new URLSearchParams(window.location.search);
  return {
    view: params.get('view'),
    quizId: params.get('quiz'),
    key: params.get('key'),
  };
}
