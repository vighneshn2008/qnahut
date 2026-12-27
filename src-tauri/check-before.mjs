/**
 * Tries the way from the last Electron version to this one, on GitHub's Windows computers:
 *
 *   node check-before.mjs <setup of 2.2.6> <setup of this version> <version>
 *
 * 2.2.6 finds the new version, downloads it and is replaced by it when it closes.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { describeForElectron } from './release.mjs';

if (!process.env.CI) throw new Error('This installs programs, so it only runs on GitHub.');

const [oldSetup, newSetup, version] = process.argv.slice(2);
const { LOCALAPPDATA, APPDATA } = process.env;
const oldFolder = path.join(LOCALAPPDATA, 'Programs', 'QNAHUT');
const program = path.join(LOCALAPPDATA, 'QNAHUT', 'qnahut.exe');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const powershell = (command) =>
  execFileSync('powershell', ['-NoProfile', '-Command', command]).toString().trim();

let failures = 0;
function check(name, isRight, details = '') {
  if (!isRight) failures += 1;
  console.log(isRight ? 'ok  ' : 'FAIL', name, details);
}
async function until(test, seconds = 60) {
  for (let i = 0; i < seconds * 2; i += 1) {
    if (await Promise.resolve(test()).catch(() => false)) return true;
    await sleep(500);
  }
  return false;
}
const answers = () => fetch('http://127.0.0.1:3000/').then((response) => response.ok);

http
  .createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (pathname === '/latest.yml') response.end(describeForElectron(newSetup, version));
    else if (pathname === `/${path.basename(newSetup)}`) response.end(fs.readFileSync(newSetup));
    else {
      response.statusCode = 404;
      response.end();
    }
  })
  .listen(9778, '127.0.0.1');

/** Runs something in the page of the Electron version. */
async function inPage(expression) {
  const pages = await (await fetch('http://127.0.0.1:9333/json')).json();
  const { webSocketDebuggerUrl } = pages.find(({ type }) => type === 'page');
  const socket = new WebSocket(webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  const answer = new Promise((resolve) => {
    socket.onmessage = ({ data }) => resolve(JSON.parse(data).result?.result?.value);
  });
  const params = { expression, awaitPromise: true, returnByValue: true };
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params }));
  const value = await Promise.race([answer, sleep(5000)]);
  socket.close();
  return value;
}
/** Saves something the way the page keeps its quizzes. */
const SAVE = `new Promise((resolve) => {
  const open = indexedDB.open('kept-database', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('things');
  open.onerror = () => resolve(false);
  open.onsuccess = () => {
    const change = open.result.transaction('things', 'readwrite');
    change.objectStore('things').put('kept-quiz', 'one');
    change.oncomplete = () => {
      open.result.close();
      resolve(true);
    };
  };
})`;
/** Whether a folder of the browser's database holds these letters. */
const holds = (folder, text) =>
  fs.existsSync(folder) &&
  fs
    .readdirSync(folder, { recursive: true })
    .filter((name) => /\.(log|ldb)$/.test(name))
    .some((name) => {
      const bytes = fs.readFileSync(path.join(folder, name));
      return bytes.includes(text) || bytes.includes(Buffer.from(text, 'utf16le'));
    });
const oldData = path.join(APPDATA, 'qnahut');
const listOld = () => (fs.existsSync(oldData) ? fs.readdirSync(oldData).join(', ') : 'nothing');
const stateOf = () => inPage('window.qnahutDesktop.updateStatus().then(({ state }) => state)');

try {
  execFileSync(oldSetup, ['/S', '/currentuser']);
  check('2.2.6 is installed', fs.existsSync(path.join(oldFolder, 'QNAHUT.exe')));
  spawn(path.join(oldFolder, 'QNAHUT.exe'), ['--remote-debugging-port=9333'], {
    env: { ...process.env, QNAHUT_UPDATE_URL: 'http://127.0.0.1:9778' },
    stdio: 'ignore',
  });
  check('it finds this version', await until(async () => (await stateOf()) === 'available'));
  await inPage("localStorage.setItem('kept-from-before', 'yes')");
  check('it saves a quiz', (await inPage(SAVE)) === true);
  await sleep(3000);
  console.log('Kept before:', listOld());
  await inPage('window.qnahutDesktop.downloadUpdate()');
  check('and downloads it', await until(async () => (await stateOf()) === 'ready'));
  await inPage('window.qnahutDesktop.closeNow()');

  check('it is replaced when it closes', await until(() => fs.existsSync(program), 120));
  await until(() => !powershell('(Get-Process QNAHUT-setup* -ErrorAction Ignore).Id'));
  await sleep(2000);
  const uninstall = 'HKCU:/Software/Microsoft/Windows/CurrentVersion/Uninstall';
  const listed = powershell(
    `Get-ItemProperty ${uninstall}/* | ? DisplayName -like 'QNAHUT*' | % { $_.DisplayName + ' ' + $_.DisplayVersion }`,
  );
  check('only this version is installed', listed === `QNAHUT ${version}`, listed);
  check('the old folder is gone', !fs.existsSync(oldFolder));
  for (const place of ['Desktop', 'Programs']) {
    const target = powershell(
      `(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('${place}') + '/QNAHUT.lnk').TargetPath`,
    );
    check(`${place} leads to it`, target.toLowerCase() === program.toLowerCase(), target);
  }
  console.log('Kept after:', listOld());
  check('the old quizzes are untouched', holds(path.join(oldData, 'IndexedDB'), 'kept-quiz'));

  spawn(program, [], { stdio: 'ignore' });
  check('it opens', await until(answers));
  await sleep(6000);
  execFileSync('taskkill', ['/F', '/IM', 'qnahut.exe']);
  await sleep(3000);
  const kept = path.join(LOCALAPPDATA, 'com.qnahut.desktop', 'EBWebView', 'Default');
  check('with the old quizzes', holds(path.join(kept, 'IndexedDB'), 'kept-quiz'));
  check('and the old settings', holds(path.join(kept, 'Local Storage'), 'kept-from-before'));
} catch (error) {
  failures += 1;
  console.log('FAIL', error);
}
console.log(failures ? `${failures} failed` : 'All fine');
process.exit(failures ? 1 : 0);
