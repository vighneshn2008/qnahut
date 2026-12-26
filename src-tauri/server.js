/** The room server and the built pages, for the Tauri trial. See electron/main.cjs. */
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { createHub } from '../server/hub.js';
import { shareName } from '../server/localName.js';

const port = Number(process.env.QNAHUT_PORT || 3000);
const pages = path.join(path.dirname(process.argv[1]), 'dist');
const indexFile = path.join(pages, 'index.html');
let name = null;
const TYPES = {
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.zip': 'application/zip',
};

// One bad request must never take the room server down in the middle of a quiz.
process.on('uncaughtException', (error) => console.error(error));
process.on('unhandledRejection', (error) => console.error(error));

function serveStatic(request, response) {
  const { pathname } = new URL(request.url, 'http://localhost');
  const file = path.join(pages, pathname);
  const relative = path.relative(pages, file);
  const isInside = relative && !relative.startsWith('..') && !path.isAbsolute(relative);
  const isFile = isInside && path.extname(relative);
  const target = isFile ? file : indexFile;
  fs.readFile(target, (error, content) => {
    if (error) {
      response.statusCode = 404;
      response.end('Not found');
      return;
    }
    const isHashed = isFile && relative.startsWith(`assets${path.sep}`);
    response.setHeader('Content-Type', TYPES[path.extname(target)] || 'application/octet-stream');
    response.setHeader(
      'Cache-Control',
      isHashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    );
    response.end(content);
  });
}

function fail(reason) {
  console.log(`FAILED ${reason}`);
  process.exit(1);
}

// The app holds the other end, so the server never outlives it, however it ends.
function finish() {
  name?.stop();
  // Long enough to tell the network that the name is free.
  setTimeout(() => process.exit(0), 100);
}
process.stdin.on('end', finish);
process.stdin.on('error', finish);
process.stdin.resume();

// Windows can let two programs share a port, so ask whether anyone answers.
const probe = net.connect(port, '127.0.0.1');
probe.once('connect', () => fail('EADDRINUSE'));
probe.once('error', () => {
  const hub = createHub({ localName: () => name?.address() ?? null });
  const createServer = () => {
    const server = http.createServer((request, response) => {
      hub.middleware(request, response, () => serveStatic(request, response));
    });
    hub.attach(server);
    return server;
  };
  const server = createServer();
  server.once('error', (error) => fail(error.code));
  server.listen({ port, host: process.env.QNAHUT_HOST }, () => {
    // Kept to this computer for a test, there is nobody to tell the name to.
    if (!process.env.QNAHUT_HOST) name = shareName({ port, createServer });
    console.log('READY');
  });
});
