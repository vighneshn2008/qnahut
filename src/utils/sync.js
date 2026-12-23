/** Everything the browser needs to talk to the room server (server/hub.js). */

const WEBSOCKET_PATH = '/__qnahut-ws';
const HOST_KEY_PREFIX = 'qnahut:host-key:';
const SCREEN_KEY_PREFIX = 'qnahut:screen-key:';
const TEAM_SESSION_KEY = 'qnahut:team-session';
export const CLOSE_DENIED = 4003;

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

/** The server's time, so a phone with a wrong clock still shows the right countdown. */
export const serverNow = () => Date.now() + clockOffset;

function noteServerTime(serverTime) {
  if (Number.isFinite(serverTime)) clockOffset = serverTime - Date.now();
}

/* ---- HTTP ---------------------------------------------------------------- */

async function requestJson(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error("Can't reach the quiz server. Check the Wi-Fi connection.");
  }
  const body = await response.json().catch(() => ({}));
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

export const joinQuiz = (quizId, identifier) =>
  postJson('/__qnahut-join', { quizId, identifier });

export const loginAsHost = (quizId, password) =>
  postJson('/__qnahut-login', { quizId, password });

export const fetchActiveQuiz = () => requestJson('/__qnahut-active').catch(() => null);

/**
 * Sends the host's changes to the server one at a time, always the newest.
 * The server rejects a write based on an older revision than its own, so a
 * stale tab cannot silently undo what the phone remote just did.
 */
export function createPublisher({ onAccepted, onConflict, onError }) {
  let pending = null;
  let busy = false;
  let retryTimer = null;
  let knownRevision = 0;

  async function flush() {
    if (busy || !pending) return;
    busy = true;
    const { quiz, buzzer } = pending;
    pending = null;
    let retryIn = 0;
    try {
      const body = await requestJson(`/__qnahut-quiz/${encodeURIComponent(quiz.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ensureHostKey(quiz.id)}`,
        },
        body: JSON.stringify({
          quiz,
          buzzer,
          baseRevision: Math.max(knownRevision, quiz.syncRevision || 0),
        }),
      });
      knownRevision = body.revision;
      onAccepted(quiz.id, body);
    } catch (error) {
      if (error.status === 409) {
        pending = null;
        knownRevision = error.body.revision;
        onConflict(error.body);
      } else {
        onError(error);
        // Network trouble is worth retrying; a refusal is not.
        if (!error.status) {
          pending ||= { quiz, buzzer };
          retryIn = 1500;
        }
      }
    }
    busy = false;
    if (retryIn) retryTimer = window.setTimeout(flush, retryIn);
    else flush();
  }

  return {
    publish(quiz, buzzer) {
      // A different quiz starts its own revision history.
      if (pending?.quiz.id !== quiz.id && !busy) knownRevision = 0;
      pending = { quiz, buzzer };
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

/** A subscription that reconnects by itself until closed or refused. */
export function connectQuiz({ quizId, key, teamId }, { onMessage, onDenied, onStatus }) {
  let socket;
  let timer;
  let closed = false;

  function connect() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    socket = new WebSocket(`${protocol}//${window.location.host}${WEBSOCKET_PATH}`);
    socket.addEventListener('open', () => {
      socket.send(JSON.stringify({ type: 'SUBSCRIBE', quizId, key, teamId }));
    });
    socket.addEventListener('message', (event) => {
      if (closed) return;
      try {
        const message = JSON.parse(event.data);
        noteServerTime(message.serverTime);
        if (message.type === 'STATE') onStatus?.(true);
        onMessage(message);
      } catch {
        // Ignore anything malformed.
      }
    });
    socket.addEventListener('close', (event) => {
      if (closed) return;
      onStatus?.(false);
      if (event.code === CLOSE_DENIED) onDenied?.();
      else timer = window.setTimeout(connect, 1000);
    });
  }

  connect();
  return {
    send(message) {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
    close() {
      closed = true;
      window.clearTimeout(timer);
      socket.close();
    },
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

export function readDeepLink() {
  const params = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.slice(1));
  return {
    view: params.get('view'),
    quizId: params.get('quiz'),
    key: params.get('key') || hash.get('key'),
  };
}
