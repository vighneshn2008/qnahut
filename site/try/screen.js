/**
 * One screen of the Try it page: the real app in a frame. Before the app starts, this puts
 * the page's own room in the place of the server, and gives the screen a memory of its own,
 * as if it were a device of its own.
 */
const { tryOut } = window.parent;
const screen = tryOut?.screens[new URLSearchParams(window.location.search).get('as')];

function start() {
  const put = (owner, name, what) =>
    Object.defineProperty(owner, name, { configurable: true, ...what });
  const { room } = tryOut;
  const realFetch = window.fetch.bind(window);

  put(window, 'localStorage', { value: screen.local });
  put(window, 'sessionStorage', { value: screen.session });
  // The picture is shown smaller than it is, so the 3D need not be drawn any finer.
  put(window, 'devicePixelRatio', { get: () => screen.ratio });
  window.WebSocket = room.Socket;
  window.fetch = (url, options) =>
    String(url).startsWith('/__qnahut') ? room.request(url, options) : realFetch(url, options);
  // Whoever has pressed something on any screen has allowed the whole page to make sounds.
  window.AudioContext = window.parent.AudioContext;
  // The other screens are here already.
  window.open = () => null;

  let isHidden = false;
  put(document, 'hidden', { get: () => isHidden || window.parent.document.hidden });
  screen.setHidden = (next) => {
    isHidden = next;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  for (const type of ['pointerdown', 'keydown'])
    window.addEventListener(type, () => screen.onUse?.(), { capture: true, passive: true });

  // The app reads what it is from the address, and its logo keeps coming from this folder.
  const base = document.createElement('base');
  base.href = new URL('./', window.location.href).href;
  document.head.prepend(base);
  // Going back leaves the page, and not only this screen.
  window.history.pushState = window.history.replaceState;
  window.history.replaceState({}, '', screen.path);

  import('../../src/main.jsx');
  import('../../src/utils/sound.js').then(({ switchSound }) => {
    screen.setSound = switchSound;
    switchSound(tryOut.isLoud);
  });
}

if (screen) start();
else window.location.replace(new URL('./try.html', window.location.href));
