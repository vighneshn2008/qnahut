import os from 'node:os';

// Adapters that exist on many Windows laptops but that phones cannot reach.
const VIRTUAL_ADAPTER =
  /vethernet|virtualbox|vmware|wsl|hyper-v|docker|vbox|tailscale|zerotier|tun|tap/i;
const PRIVATE_ADDRESS = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/;

/** This computer's addresses on its networks, the most useful one first. */
export function lanAddresses(interfaces = os.networkInterfaces()) {
  const candidates = [];
  for (const [name, entries] of Object.entries(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family !== 'IPv4' || entry.internal) continue;
      if (entry.address.startsWith('169.254.')) continue;
      const score =
        (VIRTUAL_ADAPTER.test(name) ? 0 : 2) + (PRIVATE_ADDRESS.test(entry.address) ? 1 : 0);
      candidates.push({ address: entry.address, netmask: entry.netmask, score });
    }
  }
  return candidates.sort((a, b) => b.score - a.score);
}

/** The address other devices on the Wi-Fi are most likely able to reach. */
export function localHostAddress(interfaces = os.networkInterfaces()) {
  return lanAddresses(interfaces)[0]?.address || '127.0.0.1';
}

export const asNumber = (address) =>
  address.split('.').reduce((sum, part) => sum * 256 + Number(part), 0) >>> 0;

/** Whether two IPv4 addresses belong to the same network. */
export function isSameNetwork(one, other, netmask) {
  const mask = asNumber(netmask);
  return (asNumber(one) & mask) === (asNumber(other) & mask);
}

/** Whether a request comes from the computer the server itself runs on. */
export function isThisMachine(remoteAddress, interfaces = os.networkInterfaces()) {
  const address = String(remoteAddress || '').replace(/^::ffff:/, '');
  if (address === '::1' || address.startsWith('127.')) return true;
  return Object.values(interfaces).some((entries) =>
    (entries || []).some((entry) => entry.address === address),
  );
}
