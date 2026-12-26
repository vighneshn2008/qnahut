/** Inside a web video on the big screen: a clicker still runs the quiz. */
(() => {
  if (window.top === window) return;
  const KEYS = ['t', 'n', 'p', 'b', 'l', 'pagedown', 'pageup'];
  window.addEventListener(
    'keydown',
    (event) => {
      const isPlain = !event.ctrlKey && !event.altKey && !event.metaKey && !event.repeat;
      if (!isPlain || !KEYS.includes(event.key.toLowerCase())) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      window.top.postMessage({ qnahutKey: event.key }, '*');
    },
    true,
  );
})();
