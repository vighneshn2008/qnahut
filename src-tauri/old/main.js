/** Started by carry.rs: node old.cjs <the Electron version's folder> <port> <file to write> */
import fs from 'node:fs';
import { pack, readOldData } from './read.js';

const [folder, port, target] = process.argv.slice(2);
fs.writeFileSync(target, pack(readOldData(folder, port)));
