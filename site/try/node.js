/**
 * What the room server needs from Node.js, in the browser, so that the Try it page can run
 * the real server (server/hub.js) inside itself. Nobody else can reach that room, so its
 * keys only have to differ from each other; these are no real cryptography.
 */

const encoder = new TextEncoder();

/** 64 characters that depend on everything in `text`. */
function mix(text) {
  let hex = '';
  for (let part = 0; part < 8; part += 1) {
    let value = 0x811c9dc5 ^ (part * 0x9e3779b1);
    for (const byte of encoder.encode(text)) value = Math.imul(value ^ byte, 0x01000193);
    value = Math.imul(value ^ (value >>> 15), 0x85ebca6b);
    hex += ((value ^ (value >>> 13)) >>> 0).toString(16).padStart(8, '0');
  }
  return hex;
}

function hashing(key = '') {
  let text = key;
  return {
    update(more) {
      text += `|${more}`;
      return this;
    },
    digest: () => mix(text),
  };
}

export const createHmac = (_kind, key) => hashing(key);
export const createHash = () => hashing();
export const randomBytes = () => mix(String(Math.random())).slice(0, 32);
export const scrypt = async (password, salt) => mix(`${salt}|${password}`);
export const promisify = (work) => work;
export const timingSafeEqual = (a, b) => a === b;

/** The address in the codes that teams scan: this page, where they can try it as well. */
const address = `${window.location.host}${window.location.pathname}#`;
export default {
  networkInterfaces: () => ({ page: [{ family: 'IPv4', internal: false, address }] }),
};

// Texts stay texts here, where the server would have bytes.
window.Buffer = { from: String, concat: (texts) => texts.join('') };

export class Emitter {
  #listeners = new Map();

  on(name, listener) {
    this.#listeners.set(name, [...(this.#listeners.get(name) || []), listener]);
  }

  emit(name, ...details) {
    for (const listener of this.#listeners.get(name) || []) listener(...details);
  }
}

export class WebSocketServer extends Emitter {
  clients = new Set();

  handleUpgrade(_request, socket, _head, done) {
    this.clients.add(socket);
    socket.on('close', () => this.clients.delete(socket));
    done(socket);
  }
}
