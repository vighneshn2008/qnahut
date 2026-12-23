/**
 * The host's saved quizzes. IndexedDB, because a quiz with uploaded images or
 * video quickly outgrows localStorage's few megabytes.
 */
const DB_NAME = 'qnahut';
const STORE = 'quizzes';
const ACTIVE_QUIZ_KEY = 'qnahut:active-quiz';
const SESSION_ACTIVE_QUIZ_KEY = 'qnahut:session-active-quiz';
// Where versions up to 1.0.1 saved quizzes.
const LEGACY_PREFIX = 'qnahut:quiz:';

let database;

function open() {
  database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database;
}

async function run(mode, operation) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = operation(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export function saveQuiz(quiz) {
  return run('readwrite', (store) => store.put(quiz, quiz.id));
}

export async function loadQuiz(quizId) {
  if (!quizId) return null;
  try {
    const saved = await run('readonly', (store) => store.get(quizId));
    if (saved) return saved;
  } catch {
    // Fall through to the legacy copy.
  }
  try {
    const raw = window.localStorage.getItem(`${LEGACY_PREFIX}${quizId}`);
    if (!raw) return null;
    const { accessToken: _legacy, ...quiz } = JSON.parse(raw);
    return quiz;
  } catch {
    return null;
  }
}

export const removeQuiz = (quizId) => run('readwrite', (store) => store.delete(quizId));
export const allQuizzes = () => run('readonly', (store) => store.getAll());
export const quizIds = () => run('readonly', (store) => store.getAllKeys());

export function getActiveQuizId() {
  try {
    return (
      window.sessionStorage.getItem(SESSION_ACTIVE_QUIZ_KEY) ||
      window.localStorage.getItem(ACTIVE_QUIZ_KEY)
    );
  } catch {
    return null;
  }
}

export function setActiveQuizId(quizId) {
  try {
    if (quizId) {
      window.localStorage.setItem(ACTIVE_QUIZ_KEY, quizId);
      window.sessionStorage.setItem(SESSION_ACTIVE_QUIZ_KEY, quizId);
    } else {
      window.localStorage.removeItem(ACTIVE_QUIZ_KEY);
      window.sessionStorage.removeItem(SESSION_ACTIVE_QUIZ_KEY);
    }
  } catch {
    // The current tab can still host the quiz if storage is unavailable.
  }
}
