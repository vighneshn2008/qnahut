/**
 * Tries the finished app on GitHub's computers: it brings over quizzes, opens a quiz file, and
 * replaces itself with a newer version. It installs things, so it only runs there.
 *
 *   node check.mjs <the app> <the newer version's package> <its version>
 *
 * The app's page gets one more script, which tells this one what the page shows and does what
 * it is told. That works in every browser an app may be built on.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

if (!process.env.CI) throw new Error('This installs programs, so it only runs on GitHub.');

const isWindows = process.platform === 'win32';
const [app, newer, next] = process.argv.slice(2);
const program = isWindows ? app : path.join(app, 'Contents', 'MacOS', 'qnahut');
const page = path.join(isWindows ? path.dirname(app) : `${app}/Contents/Resources`, 'app', 'dist');
const oldData = path.join(import.meta.dirname, '..', 'test', 'fixtures', 'electron-data');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'qnahut-check-'));
const PORT = 3385;
const HELPER = 'http://127.0.0.1:9777';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let shown = null;
let order = '';
let isDamaged = false;
const update = fs.readFileSync(newer);
const signature = fs.readFileSync(`${newer}.sig`, 'utf8');

const PROBE = `(async () => {
  for (;;) {
    const update = await window.qnahutDesktop?.updateStatus().catch(() => null);
    const body = JSON.stringify({
      update,
      text: document.body.innerText,
      title: document.querySelector('.desk h1')?.innerText,
      local: { ...localStorage },
    });
    const answer = await fetch('${HELPER}/say', { method: 'POST', body }).catch(() => null);
    const order = await answer?.text();
    if (order) await (0, eval)(order);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
})();`;

http
  .createServer((request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    if (request.url === '/probe.js') response.end(PROBE);
    else if (request.url === '/say') {
      let body = '';
      request.on('data', (part) => {
        body += part;
      });
      request.on('end', () => {
        shown = JSON.parse(body);
        response.end(order);
        order = '';
      });
    } else if (request.url === '/latest.json') {
      const place = { signature, url: `${HELPER}/update` };
      const platforms = Object.fromEntries(
        ['windows-x86_64', 'darwin-x86_64', 'darwin-aarch64'].map((name) => [name, place]),
      );
      response.end(JSON.stringify({ version: next, platforms }));
    } else if (request.url === '/update') {
      const bytes = Buffer.from(update);
      if (isDamaged) bytes[bytes.length >> 1] ^= 1;
      response.setHeader('Content-Length', bytes.length);
      response.end(bytes);
    } else {
      response.statusCode = 404;
      response.end();
    }
  })
  .listen(9777, '127.0.0.1');

let failures = 0;
function check(name, isRight, details = '') {
  if (!isRight) failures += 1;
  console.log(isRight ? 'ok  ' : 'FAIL', name, details);
}

async function until(test, seconds = 30) {
  for (let i = 0; i < seconds * 5; i += 1) {
    if (await test()) return true;
    await sleep(200);
  }
  return false;
}

const answers = (port) =>
  fetch(`http://127.0.0.1:${port}/__qnahut-host`).then(
    (response) => response.ok,
    () => false,
  );

function versionOf() {
  if (isWindows) {
    const ask = `(Get-Item '${app}').VersionInfo.ProductVersion`;
    return execFileSync('powershell', ['-NoProfile', '-Command', ask]).toString().trim();
  }
  const list = path.join(app, 'Contents', 'Info.plist');
  const ask = ['-c', 'Print CFBundleShortVersionString', list];
  return execFileSync('/usr/libexec/PlistBuddy', ask).toString().trim();
}

function addProbe() {
  const file = path.join(page, 'index.html');
  const html = fs.readFileSync(file, 'utf8');
  if (html.includes(HELPER)) return;
  fs.writeFileSync(
    file,
    html.replace('</body>', `<script src="${HELPER}/probe.js"></script></body>`),
  );
}

const env = {
  QNAHUT_PORT: String(PORT),
  QNAHUT_HOST: '127.0.0.1',
  QNAHUT_ELECTRON_DATA: oldData,
  QNAHUT_CARRY: 'page',
  QNAHUT_UPDATE_URL: `${HELPER}/latest.json`,
};

function start(folder, file) {
  shown = null;
  const mine = { ...env, QNAHUT_DATA: path.join(temp, folder) };
  const options = { env: { ...process.env, ...mine }, stdio: 'ignore' };
  if (!file) spawn(program, [], options);
  // As a double-click does.
  else if (isWindows) spawn('cmd', ['/c', 'start', '', file], options);
  else {
    const settings = Object.entries(mine).flatMap(([name, value]) => ['--env', `${name}=${value}`]);
    spawn('open', [...settings, '-a', app, file], options);
  }
}

async function stop() {
  order = 'window.qnahutDesktop.closeNow()';
  return until(async () => !(await answers(PORT)), 15);
}

function photo(name) {
  if (!isWindows) execFileSync('screencapture', ['-x', `${name}.png`]);
}

const back = path.join(temp, 'before');
const original = isWindows ? path.dirname(app) : app;
fs.cpSync(original, back, { recursive: true, verbatimSymlinks: true });
function putBack() {
  fs.rmSync(original, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  fs.cpSync(back, original, { recursive: true, verbatimSymlinks: true });
  addProbe();
}

try {
  addProbe();
  console.log('Version', versionOf());

  // The quizzes of the Electron version
  start('first');
  check('the page opens', await until(() => shown));
  check('old quizzes are on the home page', await until(() => /My old quiz/.test(shown.text)));
  check('and the old settings', shown?.local['old-setting'] === 'naïve ✓', shown?.local);
  check('it finds the update', await until(() => shown.update?.state === 'available'));
  check('and says so', await until(() => shown.text.includes(`${next} is out`), 5));
  photo('home');

  // A damaged update is never taken
  isDamaged = true;
  order = 'window.qnahutDesktop.downloadUpdate()';
  check('a damaged update is refused', await until(() => shown.update?.state === 'failed', 60));
  isDamaged = false;
  order = 'window.qnahutDesktop.downloadUpdate()';
  check('a good one is taken', await until(() => shown.update?.state === 'ready', 60));

  // Closing puts it in, without opening the app again
  check('the app closes', await stop());
  check('and is newer then', await until(() => versionOf() === next, 60), versionOf());
  await sleep(3000);
  check('without opening again', !(await answers(PORT)) && !(await answers(3000)));
  putBack();

  // A double-clicked file, also when the app is open already
  const files = ['first', 'second'].map((name) => path.join(temp, `${name} quiz ü.qnahut`));
  files.forEach((file) =>
    fs.copyFileSync(path.join(import.meta.dirname, '..', 'test', 'fixtures', 'quiz.qnahut'), file),
  );
  start('files', files[0]);
  check('a double-clicked quiz opens', await until(() => shown?.title), shown?.title);
  await sleep(1500);
  photo('file');
  check('the app closes', await stop());
  start('files');
  check('the page opens again', await until(() => shown));
  await sleep(3000);
  start('files', files[1]);
  check('and one more, in the open app', await until(() => shown?.title), shown?.title);
  check('the app closes', await stop());

  // Restart and update
  start('last');
  check('it finds the update again', await until(() => shown?.update?.state === 'available'));
  order = 'window.qnahutDesktop.downloadUpdate()';
  check('and takes it', await until(() => shown.update?.state === 'ready', 60));
  order = 'window.qnahutDesktop.installUpdate()';
  check('it is newer', await until(() => versionOf() === next, 60), versionOf());
  check(
    'and opens by itself',
    await until(async () => (await answers(PORT)) || (await answers(3000)), 30),
  );
  await sleep(4000);
  photo('updated');
} catch (error) {
  failures += 1;
  console.log('FAIL', error);
}
try {
  if (isWindows) execFileSync('taskkill', ['/F', '/IM', 'qnahut.exe']);
  else execFileSync('pkill', ['-x', 'qnahut']);
} catch {
  // It had closed already.
}
console.log(failures ? `${failures} failed` : 'All fine');
process.exit(failures ? 1 : 0);
