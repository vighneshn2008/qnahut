/**
 * Quiz files on this computer. The desktop app reads and writes them directly.
 * Chrome and Edge can too, once a file is picked; other browsers can only
 * download a copy.
 *
 * A "link" is what a quiz remembers about its file: a path or a file handle.
 */
export const desktop = typeof window === 'undefined' ? undefined : window.qnahutDesktop;

const hasPickers = typeof window !== 'undefined' && 'showSaveFilePicker' in window;
export const canSaveToFile = Boolean(desktop) || hasPickers;

const TYPES = [{ description: 'QNAHUT quiz', accept: { 'application/x-qnahut': ['.qnahut'] } }];
// Packages and JSON are what an AI makes, and what older versions saved.
const OPEN_TYPES = [
  {
    description: 'Quizzes',
    accept: {
      'application/x-qnahut': ['.qnahut'],
      'application/zip': ['.zip'],
      'application/json': ['.json'],
    },
  },
];
export const FILE_TYPES = '.qnahut,.zip,.json';

export const suggestedName = (quizName) =>
  `${(quizName || 'My quiz').replace(/[<>:"/\\|?*]/g, '').trim() || 'My quiz'}.qnahut`;

/** Closing a file dialog is a choice, not a mistake. */
const unlessCancelled = (error) => {
  if (error.name === 'AbortError') return null;
  throw error;
};

/** Asks which quiz to open. Null means the dialog was closed. */
export async function pickOpen() {
  if (desktop) return desktop.pickOpen();
  if (hasPickers) {
    const handles = await window.showOpenFilePicker({ types: OPEN_TYPES }).catch(unlessCancelled);
    return handles && { handle: handles[0], name: handles[0].name };
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = FILE_TYPES;
    input.onchange = () => resolve(input.files[0] ? { file: input.files[0] } : null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/** Asks where to save. Null means the dialog was closed. */
export async function pickSave(quizName) {
  const name = suggestedName(quizName);
  if (desktop) return desktop.pickSave(name);
  if (!hasPickers) return { name, download: true };
  const handle = await window
    .showSaveFilePicker({ suggestedName: name, types: TYPES })
    .catch(unlessCancelled);
  return handle && { handle, name: handle.name };
}

/** Reads a linked file: `{ file, modified }`. */
export async function readLink(link) {
  if (link.file) return { file: link.file, modified: link.file.lastModified };
  if (link.path) {
    const { bytes, modified } = await desktop.read(link.path);
    return { file: new File([bytes], link.name), modified };
  }
  if ((await link.handle.queryPermission({ mode: 'read' })) !== 'granted') {
    await link.handle.requestPermission({ mode: 'read' });
  }
  const file = await link.handle.getFile();
  return { file, modified: file.lastModified };
}

/** When the file last changed, or null if that can't be seen without asking. */
export async function lastChange(link) {
  try {
    if (link?.path) return await desktop.modified(link.path);
    if (link?.handle && (await link.handle.queryPermission({ mode: 'read' })) === 'granted') {
      return (await link.handle.getFile()).lastModified;
    }
  } catch {
    // Moved or deleted. The copy kept here still opens.
  }
  return null;
}

/** Writes the file and returns when it was changed. */
export async function writeLink(link, blob) {
  if (link.download) {
    if (desktop?.saveCopy) {
      await desktop.saveCopy(link.name, await blob.arrayBuffer());
      return null;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = link.name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return null;
  }
  if (link.path) return desktop.write(link.path, await blob.arrayBuffer());
  const stream = await link.handle.createWritable();
  await stream.write(blob);
  await stream.close();
  return (await link.handle.getFile()).lastModified;
}

/** A file dropped on the page. The desktop app also learns where it is kept. */
export async function linkForDrop(file) {
  const path = await desktop?.pathOf(file);
  return path ? { path, name: file.name } : { file, name: file.name };
}
