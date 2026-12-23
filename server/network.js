import os from 'node:os';

// Adapters that exist on many Windows laptops but that phones cannot reach.
const VIRTUAL_ADAPTER =
  /vethernet|virtualbox|vmware|wsl|hyper-v|docker|vbox|tailscale|zerotier|tun|tap/i;
const PRIVATE_ADDRESS = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/;

/** The address other devices on the Wi-Fi are most likely able to reach. */
export function localHostAddress(interfaces = os.networkInterfaces()) {
  const candidates = [];
  for (const [name, entries] of Object.entries(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family !== 'IPv4' || entry.internal) continue;
      if (entry.address.startsWith('169.254.')) continue;
      const score =
        (VIRTUAL_ADAPTER.test(name) ? 0 : 2) + (PRIVATE_ADDRESS.test(entry.address) ? 1 : 0);
      candidates.push({ address: entry.address, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address || '127.0.0.1';
}

/** Whether a request comes from the computer the server itself runs on. */
export function isThisMachine(remoteAddress, interfaces = os.networkInterfaces()) {
  const address = String(remoteAddress || '').replace(/^::ffff:/, '');
  if (address === '::1' || address.startsWith('127.')) return true;
  return Object.values(interfaces).some((entries) =>
    (entries || []).some((entry) => entry.address === address),
  );
}
