/** Reads a LevelDB folder, which is how Chromium keeps what its pages save. Never writes. */
import fs from 'node:fs';
import path from 'node:path';

const LOG_BLOCK = 32 * 1024;
const FOOTER = 48;

/** Reads numbers and pieces from a buffer, one after the other. */
export class Reader {
  constructor(buffer, at = 0) {
    this.buffer = buffer;
    this.at = at;
  }

  get isDone() {
    return this.at >= this.buffer.length;
  }

  byte() {
    if (this.isDone) throw new Error('The data ends too early.');
    this.at += 1;
    return this.buffer[this.at - 1];
  }

  bytes(length) {
    if (this.at + length > this.buffer.length) throw new Error('The data ends too early.');
    this.at += length;
    return this.buffer.subarray(this.at - length, this.at);
  }

  varint() {
    let value = 0;
    let scale = 1;
    for (;;) {
      const byte = this.byte();
      value += (byte & 0x7f) * scale;
      if (byte < 0x80) return value;
      scale *= 128;
    }
  }

  /** A piece with its length in front. */
  piece() {
    return this.bytes(this.varint());
  }
}

export function unsnappy(packed) {
  const reader = new Reader(packed);
  const out = Buffer.alloc(reader.varint());
  let at = 0;
  while (!reader.isDone) {
    const tag = reader.byte();
    const kind = tag & 3;
    if (kind === 0) {
      let length = tag >> 2;
      if (length >= 60) length = reader.bytes(length - 59).readUIntLE(0, length - 59);
      at += reader.bytes(length + 1).copy(out, at);
    } else {
      const length = kind === 1 ? ((tag >> 2) & 7) + 4 : (tag >> 2) + 1;
      let back;
      if (kind === 1) back = ((tag >> 5) << 8) | reader.byte();
      else back = reader.bytes(kind === 2 ? 2 : 4).readUIntLE(0, kind === 2 ? 2 : 4);
      if (back === 0 || back > at) throw new Error('The packed data is damaged.');
      // One by one, since a piece may repeat itself.
      for (let i = 0; i < length; i += 1, at += 1) out[at] = out[at - back];
    }
  }
  return out;
}

/** The records of a log. What was being written during a crash is left out. */
function* logRecords(file) {
  const data = fs.readFileSync(file);
  let parts = [];
  for (let block = 0; block < data.length; block += LOG_BLOCK) {
    const end = Math.min(block + LOG_BLOCK, data.length);
    let at = block;
    while (at + 7 <= end) {
      const length = data.readUInt16LE(at + 4);
      const type = data[at + 6];
      if (type === 0 || at + 7 + length > end) break;
      const part = data.subarray(at + 7, at + 7 + length);
      at += 7 + length;
      if (type === 1 || type === 2) parts = [];
      parts.push(part);
      if (type === 1 || type === 4) yield Buffer.concat(parts);
    }
  }
}

function* blockEntries(file, handle) {
  const offset = handle.varint();
  const size = handle.varint();
  const raw = file.subarray(offset, offset + size);
  const packing = file[offset + size];
  if (packing > 1) throw new Error('The data is packed in an unknown way.');
  const block = packing === 1 ? unsnappy(raw) : raw;
  const restarts = block.readUInt32LE(block.length - 4);
  const reader = new Reader(block.subarray(0, block.length - 4 - restarts * 4));
  let key = Buffer.alloc(0);
  while (!reader.isDone) {
    const shared = reader.varint();
    const fresh = reader.varint();
    const length = reader.varint();
    key = Buffer.concat([key.subarray(0, shared), reader.bytes(fresh)]);
    yield [key, reader.bytes(length)];
  }
}

/** Which files count. Others are leftovers that may hold deleted things. */
function liveFiles(folder) {
  const manifest = fs.readFileSync(path.join(folder, 'CURRENT'), 'utf8').trim();
  const tables = new Set();
  let firstLog = 0;
  for (const record of logRecords(path.join(folder, manifest))) {
    const reader = new Reader(record);
    while (!reader.isDone) {
      const tag = reader.varint();
      if (tag === 1) reader.piece();
      else if (tag === 2) firstLog = reader.varint();
      else if (tag === 3 || tag === 4 || tag === 9) reader.varint();
      else if (tag === 5) {
        reader.varint();
        reader.piece();
      } else if (tag === 6) {
        reader.varint();
        tables.delete(reader.varint());
      } else if (tag === 7) {
        reader.varint();
        tables.add(reader.varint());
        reader.varint();
        reader.piece();
        reader.piece();
      } else throw new Error('The list of files is damaged.');
    }
  }
  return { tables, firstLog };
}

/** Everything in the folder: [key, value] pairs of buffers, only the newest of each. */
export function readLevelDb(folder) {
  const newest = new Map();
  const keep = (key, order, value) => {
    const id = key.toString('latin1');
    const known = newest.get(id);
    if (!known || known.order <= order) newest.set(id, { key, order, value });
  };

  const { tables, firstLog } = liveFiles(folder);
  for (const name of fs.readdirSync(folder)) {
    const number = parseInt(name, 10);
    if (/\.(ldb|sst)$/.test(name) && tables.has(number)) {
      const file = fs.readFileSync(path.join(folder, name));
      const footer = new Reader(file.subarray(file.length - FOOTER));
      footer.varint();
      footer.varint();
      for (const [, handle] of blockEntries(file, footer)) {
        for (const [key, value] of blockEntries(file, new Reader(handle))) {
          const end = key.length - 8;
          const isPut = key[end] === 1;
          const order = key.readUIntLE(end + 1, 6);
          keep(Buffer.from(key.subarray(0, end)), order, isPut ? value : null);
        }
      }
    } else if (name.endsWith('.log') && number >= firstLog) {
      for (const record of logRecords(path.join(folder, name))) {
        let order = record.readUIntLE(0, 6);
        const reader = new Reader(record, 12);
        for (; !reader.isDone; order += 1) {
          const isPut = reader.byte() === 1;
          const key = reader.piece();
          keep(key, order, isPut ? reader.piece() : null);
        }
      }
    }
  }
  return [...newest.values()].filter(({ value }) => value).map(({ key, value }) => [key, value]);
}
