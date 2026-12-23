/**
 * What this computer remembers besides the quizzes being worked on (storage.js):
 *  - media    the pictures, videos and sounds quizzes link to, by id
 *  - recents  one entry per quiz on the home page, with the file it belongs to
 *  - saved    each quiz as it was last saved, to go back to on "Don't save"
 */
const DB_NAME = 'qnahut-library';
const STORES = ['media', 'recents', 'saved'];

let database;

function open() {
  database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      STORES.forEach((name) => request.result.createObjectStore(name));
    };
    request.onsuccess = () => {
      // A newer version in another tab must not wait for this one.
      request.result.onversionchange = () => {
        request.result.close();
        database = null;
      };
      resolve(request.result);
    };
    request.onerror = () => {
      database = null;
      reject(request.error);
    };
  });
  return database;
}

async function run(name, mode, operation) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(name, mode);
    const request = operation(transaction.objectStore(name));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function table(name) {
  return {
    get: (key) => run(name, 'readonly', (store) => store.get(key)),
    keys: () => run(name, 'readonly', (store) => store.getAllKeys()),
    all: () => run(name, 'readonly', (store) => store.getAll()),
    put: (key, value) => run(name, 'readwrite', (store) => store.put(value, key)),
    remove: (key) => run(name, 'readwrite', (store) => store.delete(key)),
  };
}

export const media = table('media');
export const recents = table('recents');
export const saved = table('saved');
