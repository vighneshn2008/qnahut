import { createHub } from '../../server/hub.js';
import { Emitter } from './node.js';

/**
 * The room server of the app, running inside this page. The screens talk to it as they
 * would over the Wi-Fi: with `request` instead of fetch, and `Socket` instead of WebSocket.
 */
export function createRoom() {
  const hub = createHub({ isHostMachine: () => true });
  const server = new Emitter();
  hub.attach(server);

  function request(url, { method = 'GET', headers = {}, body = '' } = {}) {
    return new Promise((resolve) => {
      const answer = (status, text) => resolve(new Response(text, { status }));
      // Pictures a visitor adds stay inside the quiz: there is no address to serve them at.
      if (url.startsWith('/__qnahut-asset/')) {
        answer(403, '{}');
        return;
      }
      const incoming = Object.assign(new Emitter(), {
        url,
        method,
        headers: Object.fromEntries(
          Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
        ),
        socket: { remoteAddress: 'this page' },
        destroy() {},
      });
      const outgoing = {
        statusCode: 200,
        setHeader() {},
        end(text) {
          answer(this.statusCode, text);
        },
      };
      hub.middleware(incoming, outgoing, () => answer(404, '{}'));
      incoming.emit('data', body);
      incoming.emit('end');
    });
  }

  /** The screen's end of a connection, with the few parts of a WebSocket the app uses. */
  class Socket extends EventTarget {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSED = 3;

    readyState = Socket.CONNECTING;
    #far = new Emitter();

    constructor() {
      super();
      window.setTimeout(() => this.#open());
    }

    #tell(name, details) {
      this.dispatchEvent(Object.assign(new Event(name), details));
    }

    #open() {
      if (this.readyState !== Socket.CONNECTING) return;
      this.readyState = Socket.OPEN;
      const far = this.#far;
      Object.defineProperty(far, 'readyState', { get: () => this.readyState });
      Object.assign(far, {
        bufferedAmount: 0,
        send: (data, done) =>
          window.setTimeout(() => {
            if (this.readyState === Socket.OPEN) this.#tell('message', { data });
            done?.();
          }),
        ping: () => far.emit('pong'),
        close: (code) => this.close(code),
        terminate: () => this.close(),
      });
      server.emit('upgrade', { url: '/__qnahut-ws' }, far, null);
      this.#tell('open');
    }

    send(data) {
      window.setTimeout(() => this.readyState === Socket.OPEN && this.#far.emit('message', data));
    }

    close(code = 1000) {
      if (this.readyState === Socket.CLOSED) return;
      this.readyState = Socket.CLOSED;
      this.#far.emit('close');
      window.setTimeout(() => this.#tell('close', { code }));
    }
  }

  return { request, Socket };
}
