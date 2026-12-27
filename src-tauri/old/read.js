/**
 * What the pages of the Electron version saved: IndexedDB and localStorage. A Mac's own browser
 * keeps things in another way, so there the files can't just be copied, as on Windows.
 */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { Reader, readLevelDb, unsnappy } from './leveldb.js';

const DATA_INDEX = 1;
const FILES_INDEX = 3;

const utf16 = (bytes) => Buffer.from(bytes).swap16().toString('utf16le');
const text = (reader) => utf16(reader.bytes(reader.varint() * 2));
const littleEndian = (bytes) => bytes.reduceRight((sum, byte) => sum * 256 + byte, 0);

/** Every key starts with the numbers of its database, store and index. */
function readPrefix(reader) {
  const sizes = reader.byte();
  const [database, store, index] = [(sizes >> 5) + 1, ((sizes >> 2) & 7) + 1, (sizes & 3) + 1].map(
    (size) => littleEndian(reader.bytes(size)),
  );
  return { database, store, index };
}

function readKey(reader) {
  const type = reader.byte();
  if (type === 1) return text(reader);
  if (type === 3) return reader.bytes(8).readDoubleLE();
  throw new Error('A key of an unknown kind.');
}

/** The files that belong to a value: { number, type }. */
function readFiles(value) {
  const reader = new Reader(value);
  const files = [];
  while (!reader.isDone) {
    const kind = reader.byte();
    if (kind > 1) throw new Error('A file of an unknown kind.');
    const file = { number: reader.varint(), type: text(reader) };
    if (kind === 1) text(reader);
    reader.varint();
    if (kind === 1) reader.varint();
    files.push(file);
  }
  return files;
}

class Values extends v8.Deserializer {
  constructor(buffer, fileAt) {
    super(buffer);
    this.fileAt = fileAt;
  }

  _readHostObject() {
    const kind = String.fromCharCode(this.readRawBytes(1)[0]);
    if (kind !== 'i') throw new Error('A value of an unknown kind.');
    return this.fileAt(this.readUint32());
  }
}

function readValue(value, files, open) {
  const start = new Reader(value);
  // How often it was changed.
  start.varint();
  let data = value.subarray(start.at);
  // A big value is packed, or in a file of its own.
  if (data[0] === 0xff && data[1] === 0x11 && data[2] === 1) data = open(files.pop());
  if (data[0] === 0xff && data[1] === 0x11 && data[2] === 2) data = unsnappy(data.subarray(3));

  // Chromium's own version comes first, then V8's.
  const reader = new Reader(data);
  reader.byte();
  reader.varint();
  if (data[reader.at] === 0xfe) reader.bytes(13);
  const values = new Values(data.subarray(reader.at), (index) => {
    const { type } = files[index];
    return { type, bytes: open(files[index]) };
  });
  values.readHeader();
  return values.readValue();
}

function readDatabases(folder, origin) {
  const entries = readLevelDb(path.join(folder, `${origin}.indexeddb.leveldb`));
  const databases = new Map();
  const databaseOf = (id) => {
    if (!databases.has(id)) databases.set(id, { version: 1, stores: new Map() });
    return databases.get(id);
  };
  const storeOf = (id, store) => {
    const { stores } = databaseOf(id);
    if (!stores.has(store)) stores.set(store, { rows: new Map(), files: new Map() });
    return stores.get(store);
  };

  for (const [key, value] of entries) {
    const reader = new Reader(key);
    const { database, store, index } = readPrefix(reader);
    if (database === 0) {
      if (reader.byte() === 201) {
        text(reader);
        databaseOf(littleEndian(value)).name = text(reader);
      }
    } else if (store === 0) {
      const type = reader.byte();
      if (type === 4) databaseOf(database).version = new Reader(value).varint();
      if (type === 50) {
        const id = reader.varint();
        if (reader.byte() === 0) storeOf(database, id).name = utf16(value);
      }
    } else if (index === DATA_INDEX || index === FILES_INDEX) {
      const { rows, files } = storeOf(database, store);
      const id = readKey(reader);
      if (index === DATA_INDEX) rows.set(id, value);
      else files.set(id, readFiles(value));
    }
  }

  return [...databases]
    .filter(([, { name }]) => name)
    .map(([id, { name, version, stores }]) => {
      const open = ({ number }) => {
        const place = [id, (number >> 8) & 0xff, number].map((part) => part.toString(16));
        place[1] = place[1].padStart(2, '0');
        return fs.readFileSync(path.join(folder, `${origin}.indexeddb.blob`, ...place));
      };
      const readRow = ({ files }, key, value) => {
        try {
          return [[key, readValue(value, [...(files.get(key) || [])], open)]];
        } catch (error) {
          // One damaged picture must not keep the quizzes back.
          console.error(`${name}: ${key}: ${error.message}`);
          return [];
        }
      };
      return {
        name,
        version,
        stores: [...stores.values()]
          .filter((store) => store.name)
          .map((store) => ({
            name: store.name,
            rows: [...store.rows].flatMap(([key, value]) => readRow(store, key, value)),
          })),
      };
    });
}

function readSettings(folder, address) {
  const start = `_${address}\0`;
  const settings = {};
  // One byte a letter, or two.
  const words = (bytes) => bytes.subarray(1).toString(bytes[0] === 1 ? 'latin1' : 'utf16le');
  for (const [key, value] of readLevelDb(folder)) {
    if (key.toString('latin1', 0, start.length) === start) {
      settings[words(key.subarray(start.length))] = words(value);
    }
  }
  return settings;
}

/** `folder` is the Electron version's, `port` where it had its pages. */
export function readOldData(folder, port = 3000) {
  const indexed = path.join(folder, 'IndexedDB');
  const settings = path.join(folder, 'Local Storage', 'leveldb');
  const origin = `http_127.0.0.1_${port}`;
  return {
    databases: fs.existsSync(path.join(indexed, `${origin}.indexeddb.leveldb`))
      ? readDatabases(indexed, origin)
      : [],
    settings: fs.existsSync(settings) ? readSettings(settings, `http://127.0.0.1:${port}`) : {},
  };
}

/**
 * All of it as one piece for the page, see bridge.js: the length of the description, the
 * description, and then the files it points at.
 */
export function pack(data) {
  const files = [];
  let at = 0;
  const description = Buffer.from(
    JSON.stringify(data, (key, value) => {
      if (!(value?.bytes instanceof Uint8Array)) return value;
      files.push(value.bytes);
      at += value.bytes.length;
      return { $file: [at - value.bytes.length, at], type: value.type };
    }),
  );
  const length = Buffer.alloc(4);
  length.writeUInt32LE(description.length);
  return Buffer.concat([length, description, ...files]);
}
