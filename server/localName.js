/**
 * A name for the quiz on the local network: qnahut.local. Phones ask the whole
 * network who has a name that ends in .local (multicast DNS, RFC 6762), and this
 * answers. It needs no internet. Where it can't work, the number still does.
 */
import dgram from 'node:dgram';
import net from 'node:net';
import { asNumber, isSameNetwork, lanAddresses, localHostAddress } from './network.js';

const GROUP = '224.0.0.251';
const MDNS_PORT = 5353;
const TYPE = { A: 1, AAAA: 28, NSEC: 47, ANY: 255 };
const FOR_US = 0x8001; // The internet class, with "forget what you knew" in the top bit.
const LIFETIME_S = 120;
const MAX_NAMES = 9;
const LOOK_AGAIN_MS = 5000;

const nameOf = (number) => `qnahut${number > 1 ? `-${number}` : ''}.local`;

function encodeName(name) {
  const labels = name.split('.').map((label) => Buffer.from(label));
  return Buffer.concat([
    ...labels.flatMap((label) => [Buffer.from([label.length]), label]),
    Buffer.from([0]),
  ]);
}

/** Reads a name, which may continue somewhere earlier in the packet. */
function decodeName(packet, start) {
  const labels = [];
  let offset = start;
  let end = null;
  for (let jumps = 0; jumps < 20;) {
    const length = packet.readUInt8(offset);
    if (length === 0) return { name: labels.join('.').toLowerCase(), end: end ?? offset + 1 };
    if (length >= 0xc0) {
      end ??= offset + 2;
      offset = packet.readUInt16BE(offset) & 0x3fff;
      jumps += 1;
    } else {
      labels.push(packet.toString('utf8', offset + 1, offset + 1 + length));
      offset += 1 + length;
    }
  }
  throw new Error('A name that never ends');
}

/** The questions in a packet, and the addresses it says names have. */
export function readPacket(packet) {
  const id = packet.readUInt16BE(0);
  const isAnswer = Boolean(packet.readUInt16BE(2) & 0x8000);
  const questions = [];
  const addresses = [];
  let offset = 12;
  for (let left = packet.readUInt16BE(4); left > 0; left -= 1) {
    const { name, end } = decodeName(packet, offset);
    const kind = packet.readUInt16BE(end + 2);
    questions.push({ name, type: packet.readUInt16BE(end), wantsDirect: kind >= 0x8000 });
    offset = end + 4;
  }
  const records = [6, 8, 10].reduce((sum, at) => sum + packet.readUInt16BE(at), 0);
  for (let left = records; left > 0; left -= 1) {
    const { name, end } = decodeName(packet, offset);
    const data = end + 10;
    const size = packet.readUInt16BE(end + 8);
    if (packet.readUInt16BE(end) === TYPE.A && size === 4) {
      const address = [...packet.subarray(data, data + 4)].join('.');
      addresses.push({ name, address, lifetime: packet.readUInt32BE(end + 4) });
    }
    offset = data + size;
  }
  return { id, isAnswer, questions, addresses };
}

function header({ id = 0, flags = 0, questions = 0, answers = 0 }) {
  const bytes = Buffer.alloc(12);
  [id, flags, questions, answers].forEach((value, index) => bytes.writeUInt16BE(value, index * 2));
  return bytes;
}

function question(name, type) {
  const kind = Buffer.alloc(4);
  kind.writeUInt16BE(type, 0);
  kind.writeUInt16BE(1, 2);
  return Buffer.concat([encodeName(name), kind]);
}

function record(name, type, data, lifetime, kind = FOR_US) {
  const middle = Buffer.alloc(10);
  middle.writeUInt16BE(type, 0);
  middle.writeUInt16BE(kind, 2);
  middle.writeUInt32BE(lifetime, 4);
  middle.writeUInt16BE(data.length, 8);
  return Buffer.concat([encodeName(name), middle, data]);
}

export const askFor = (name, type = TYPE.A) =>
  Buffer.concat([header({ questions: 1 }), question(name, type)]);

/**
 * Says where `name` is. A plain DNS client (`legacy`) wants its own question back.
 * Asked for an IPv6 address, it says there is none, so that phones don't wait for one.
 */
export function answerFor(name, address, { type = TYPE.A, lifetime = LIFETIME_S, legacy } = {}) {
  const kind = legacy ? 1 : FOR_US;
  const seconds = legacy ? Math.min(lifetime, 10) : lifetime;
  const onlyIPv4 = Buffer.concat([encodeName(name), Buffer.from([0, 1, 0x40])]);
  const answer =
    type === TYPE.AAAA
      ? record(name, TYPE.NSEC, onlyIPv4, seconds, kind)
      : record(name, TYPE.A, Buffer.from(address.split('.').map(Number)), seconds, kind);
  return Buffer.concat([
    header({ id: legacy?.id, flags: 0x8400, questions: legacy ? 1 : 0, answers: 1 }),
    ...(legacy ? [question(name, type)] : []),
    answer,
  ]);
}

function shut(socket) {
  try {
    socket.close();
  } catch {
    // It already was.
  }
}

/** Whether anyone answers there. Windows can let two programs share a port. */
function isPortTaken(port) {
  return new Promise((resolve) => {
    const probe = net.connect(port, '127.0.0.1');
    probe.once('connect', () => {
      probe.destroy();
      resolve(true);
    });
    probe.once('error', () => resolve(false));
  });
}

/** Also serves the quiz where browsers look first, so nobody has to type a port. */
async function openPort80(createServer) {
  if (!createServer || (await isPortTaken(80))) return null;
  const server = createServer();
  return new Promise((resolve) => {
    server.once('error', () => resolve(null));
    server.listen(80, () => resolve(server));
  });
}

/**
 * Answers to qnahut.local, or to qnahut-2.local and so on when another computer has
 * the name. `address()` is what people type, or null while the name isn't ours.
 */
export function shareName({
  port,
  createServer,
  addresses = lanAddresses,
  mdnsPort = MDNS_PORT,
  waitMs = 250,
}) {
  const sockets = new Map();
  let number = 1;
  let isOurs = false;
  let isStopped = false;
  let checking = null;
  let front = null;

  const send = (socket, packet, to = mdnsPort, host = GROUP) =>
    socket.send(packet, to, host, () => {});
  const announce = (lifetime) => {
    for (const [address, { socket }] of sockets) {
      send(socket, answerFor(nameOf(number), address, { lifetime }));
    }
  };

  /** Asks three times whether another computer has the name, then takes it. */
  function check() {
    clearTimeout(checking);
    isOurs = false;
    let asked = 0;
    const step = () => {
      if (asked < 3) {
        for (const { socket } of sockets.values()) send(socket, askFor(nameOf(number)));
        asked += 1;
        checking = setTimeout(step, waitMs);
      } else {
        isOurs = true;
        announce();
        checking = setTimeout(announce, 1000);
      }
      checking.unref();
    };
    step();
  }

  function hear(address, netmask, socket, packet, from) {
    // Some systems hand every network's packets to every socket.
    if (!isSameNetwork(from.address, address, netmask)) return;
    const { id, isAnswer, questions, addresses: found } = readPacket(packet);
    const name = nameOf(number);

    if (isAnswer) {
      // Whoever already had the name keeps it. Of two that took it at the same moment,
      // the one with the lower address does.
      const isTaken = found.some(
        (entry) =>
          entry.name === name &&
          entry.lifetime > 0 &&
          !sockets.has(entry.address) &&
          (!isOurs || asNumber(entry.address) < asNumber(address)),
      );
      if (isTaken && number < MAX_NAMES) {
        if (isOurs) announce(0);
        number += 1;
        check();
      }
      return;
    }
    if (!isOurs) return;
    for (const { name: asked, type, wantsDirect } of questions) {
      if (asked !== name || ![TYPE.A, TYPE.AAAA, TYPE.ANY].includes(type)) continue;
      const legacy = from.port === mdnsPort ? undefined : { id };
      const answer = answerFor(name, address, { type, legacy });
      if (legacy || wantsDirect) send(socket, answer, from.port, from.address);
      if (!legacy) send(socket, answer);
    }
  }

  function open({ address, netmask }) {
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    const entry = { socket };
    sockets.set(address, entry);
    socket.on('error', () => {
      if (sockets.get(address) === entry) sockets.delete(address);
      shut(socket);
    });
    socket.on('message', (packet, from) => {
      try {
        hear(address, netmask, socket, packet, from);
      } catch {
        // Not a packet we understand.
      }
    });
    return new Promise((resolve) => {
      socket.once('close', resolve);
      socket.bind(mdnsPort, () => {
        try {
          socket.addMembership(GROUP, address);
          socket.setMulticastInterface(address);
          socket.setMulticastTTL(255);
        } catch {
          sockets.delete(address);
          shut(socket);
        }
        resolve();
      });
      socket.unref();
    });
  }

  /** Follows the computer to another network. */
  async function look() {
    const now = addresses();
    const isGone = (address) => !now.some((entry) => entry.address === address);
    for (const [address, { socket }] of sockets) {
      if (!isGone(address)) continue;
      sockets.delete(address);
      shut(socket);
    }
    const added = now.filter(({ address }) => !sockets.has(address));
    await Promise.all(added.map(open));
    if (isStopped) return;
    if (added.some(({ address }) => sockets.has(address))) {
      number = 1;
      check();
    }
  }

  const ready = Promise.all([
    look(),
    openPort80(createServer).then((server) => {
      front = server;
      if (isStopped) server?.close();
    }),
  ]);
  const timer = setInterval(() => look().catch(() => {}), LOOK_AGAIN_MS);
  timer.unref();

  return {
    ready,
    address() {
      // The number on the screens and the name must lead to the same place.
      if (!isOurs || !sockets.has(localHostAddress())) return null;
      return front || port === 80 ? nameOf(number) : `${nameOf(number)}:${port}`;
    },
    stop() {
      isStopped = true;
      clearInterval(timer);
      clearTimeout(checking);
      if (isOurs) announce(0);
      isOurs = false;
      for (const { socket } of sockets.values()) setTimeout(shut, 50, socket);
      sockets.clear();
      front?.close();
    },
  };
}
