/**
 * Quiz files for the desktop app. The page can only write to files the person
 * picked or opened, and only read files that can be a quiz.
 */
const { app, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const FILTERS = [
  { name: 'QNAHUT quiz', extensions: ['qnahut'] },
  { name: 'Older quiz package', extensions: ['zip', 'json'] },
];
const isQuizFile = (file) => /\.(qnahut|zip|json)$/i.test(String(file));

/** The quiz file a program was started with, if any. */
const fileInArguments = (args) =>
  args.slice(1).find((arg) => /\.qnahut$/i.test(arg) && !arg.startsWith('-')) || null;

const linkTo = (file) => ({ path: path.resolve(file), name: path.basename(file) });

/** Writes beside the file and swaps, so a power cut never leaves half a quiz. */
async function writeSafely(file, bytes) {
  const draft = `${file}.${process.pid}.saving`;
  await fs.writeFile(draft, Buffer.from(bytes));
  // Virus scanners and cloud folders can hold a file for a moment.
  for (let attempt = 0; ; attempt += 1) {
    try {
      await fs.rename(draft, file);
      break;
    } catch (error) {
      if (attempt >= 6) {
        await fs.rm(draft, { force: true });
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }
  return (await fs.stat(file)).mtimeMs;
}

const EXPLAIN = {
  ENOENT: 'The file or its folder was moved or deleted.',
  EPERM: 'Windows didn’t allow it. The file may be open in another program.',
  EACCES: 'Windows didn’t allow it. Try another folder.',
  EBUSY: 'The file is open in another program.',
  ENOSPC: 'The disk is full.',
  EROFS: 'That disk can’t be written to.',
};

function wireFiles({ getWindow, handle }) {
  const listFile = path.join(app.getPath('userData'), 'quiz-files.json');
  const allowed = new Set();
  const ready = fs
    .readFile(listFile, 'utf8')
    .then((text) => JSON.parse(text).forEach((file) => allowed.add(file)))
    .catch(() => {});

  function allow(file) {
    const link = linkTo(file);
    allowed.add(link.path);
    fs.writeFile(listFile, JSON.stringify([...allowed].slice(-200))).catch(() => {});
    app.addRecentDocument(link.path);
    return link;
  }

  /** Turns Windows error codes into words. */
  const explained =
    (task) =>
    async (...args) => {
      try {
        return { value: await task(...args) };
      } catch (error) {
        return { error: EXPLAIN[error.code] || error.message };
      }
    };

  handle(
    'files:pick-open',
    explained(async () => {
      const { filePaths } = await dialog.showOpenDialog(getWindow(), {
        title: 'Open a quiz',
        filters: [{ name: 'Quizzes', extensions: ['qnahut', 'zip', 'json'] }],
        properties: ['openFile'],
      });
      return filePaths[0] ? allow(filePaths[0]) : null;
    }),
  );

  handle(
    'files:pick-save',
    explained(async (name) => {
      const { filePath } = await dialog.showSaveDialog(getWindow(), {
        title: 'Save quiz',
        defaultPath: path.join(app.getPath('documents'), path.basename(String(name))),
        filters: FILTERS.slice(0, 1),
      });
      return filePath ? allow(filePath) : null;
    }),
  );

  handle(
    'files:read',
    explained(async (file) => {
      if (!isQuizFile(file)) throw new Error('That is not a QNAHUT quiz.');
      const [bytes, { mtimeMs }] = await Promise.all([fs.readFile(file), fs.stat(file)]);
      allow(file);
      return { bytes, modified: mtimeMs };
    }),
  );

  handle(
    'files:write',
    explained(async (file, bytes) => {
      await ready;
      if (!allowed.has(path.resolve(String(file)))) throw new Error('Choose where to save first.');
      return writeSafely(path.resolve(file), bytes);
    }),
  );

  handle(
    'files:modified',
    explained(async (file) => (await fs.stat(String(file))).mtimeMs),
  );

  ipcMain.on('files:show', (_event, file) => {
    if (isQuizFile(file)) shell.showItemInFolder(path.resolve(file));
  });
}

module.exports = { fileInArguments, linkTo, wireFiles };
