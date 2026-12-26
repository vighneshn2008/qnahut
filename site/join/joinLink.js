/**
 * The page on the quiz computer that a team should open, or null if the address
 * can't be one. Only addresses inside a home or school network are accepted, and
 * QNAHUT's own names there, so a link to this site can't send anyone to a
 * stranger's page.
 */
export function joinLink(address, code) {
  const bare = address
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');
  const hash = code.trim() ? `#code=${encodeURIComponent(code.trim())}` : '';
  const isPort = (port) => port >= 1 && port <= 65535;

  const named = /^(qnahut(?:-[2-9])?\.local)(?::(\d{1,5}))?$/i.exec(bare);
  if (named) {
    const port = Number(named[2] || 3000);
    return isPort(port) ? `http://${named[1].toLowerCase()}:${port}/join${hash}` : null;
  }

  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?::(\d{1,5}))?$/.exec(bare);
  if (!match) return null;
  const parts = match.slice(1, 5).map(Number);
  const port = Number(match[5] || 3000);
  const [a, b] = parts;
  const isLocal =
    a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || a === 127;
  if (!isLocal || parts.some((part) => part > 255) || !isPort(port)) return null;
  return `http://${parts.join('.')}:${port}/join${hash}`;
}

const PAGES = ['/join', '/team', '/remote', '/screen'];

/** The page a scanned QNAHUT code leads to, or null for anybody else's code. */
export function scannedLink(text) {
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  const home = url.protocol === 'http:' && !url.username && joinLink(url.host, '');
  if (!home || !PAGES.includes(url.pathname)) return null;
  return `${new URL(home).origin}${url.pathname}${url.search}${url.hash}`;
}
