/**
 * Uploaded pictures, videos and sounds. While a quiz is open they are kept once,
 * as files, and the quiz holds short links to them. That keeps every save and
 * every message small, however big the videos are.
 */
import { media } from './library.js';
import { swapTexts } from './swapTexts.js';
import { getHostKey, uploadAsset } from './sync.js';

const LINK = '/__qnahut-asset/';
const LINK_ID = /^\/__qnahut-asset\/([a-f0-9]{40})$/;
const ANY_LINK = /\/__qnahut-asset\/([a-f0-9]{40})/g;
/** Anything smaller isn't worth a request of its own. */
const SMALLEST = 2048;

const isUpload = (value) =>
  typeof value === 'string' && value.length > SMALLEST && value.startsWith('data:');

/** The quiz's parts never change in place, so each is only searched once. */
const known = new WeakMap();

/** Every upload still written out in full somewhere in `value`. */
export function uploadsIn(value) {
  if (isUpload(value)) return [value];
  if (!value || typeof value !== 'object') return [];
  if (known.has(value)) return known.get(value);
  const found = [...new Set(Object.values(value).flatMap(uploadsIn))];
  known.set(value, found);
  return found;
}

export const mediaIdsIn = (value) =>
  new Set([...JSON.stringify(value ?? null).matchAll(ANY_LINK)].map((match) => match[1]));

function readAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Files the uploads found in `value` and returns what to swap: upload to link. */
export async function storeUploads(value, quizId) {
  const swaps = new Map();
  for (const upload of uploadsIn(value)) {
    const blob = await (await fetch(upload)).blob();
    const id = await uploadAsset(blob, getHostKey(quizId));
    await media.put(id, blob);
    swaps.set(upload, `${LINK}${id}`);
  }
  return swaps;
}

/** Gives the server files it doesn't have, such as after a restart. */
export async function sendMedia(ids, quizId) {
  for (const id of ids) {
    const blob = await media.get(id);
    if (blob) await uploadAsset(blob, getHostKey(quizId));
  }
}

/** Makes sure links in `value` show before the quiz itself has been sent. */
export async function restoreMedia(value) {
  const missing = [];
  for (const id of mediaIdsIn(value)) {
    const response = await fetch(`${LINK}${id}`, { method: 'HEAD' }).catch(() => null);
    if (response?.status === 404) missing.push(id);
  }
  await sendMedia(missing);
  return missing.length > 0;
}

/** Writes the files back into the quiz, for a package that works anywhere. */
export async function embedMedia(value) {
  const swaps = new Map();
  async function visit(part) {
    if (typeof part === 'string') {
      const id = LINK_ID.exec(part)?.[1];
      if (!id || swaps.has(part)) return;
      const blob =
        (await media.get(id).catch(() => null)) ||
        (await fetch(part).then((response) => (response.ok ? response.blob() : null)));
      if (blob) swaps.set(part, await readAsDataUrl(blob));
    } else if (part && typeof part === 'object') {
      for (const inner of Object.values(part)) await visit(inner);
    }
  }
  await visit(value);
  return swapTexts(value, swaps);
}

/** Deletes files that none of these quizzes use. */
export async function cleanMedia(quizzes) {
  const used = mediaIdsIn(quizzes);
  for (const id of await media.keys()) if (!used.has(id)) await media.remove(id);
}
