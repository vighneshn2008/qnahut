/**
 * Pictures, videos and sounds, kept once and served by address. A quiz refers
 * to them by link, so a change of score never sends them again.
 *
 * An id is the hash of the content. Nobody can guess one, and a file never
 * changes under its address, so browsers may keep it for good.
 */
import { createHash } from 'node:crypto';

export const ASSET_PATH = '/__qnahut-asset/';
const LINK = /\/__qnahut-asset\/([a-f0-9]{40})/g;
const SAFE_TYPE = /^(image|video|audio)\/[\w.+-]+$/;
/** Long enough for the quiz that uses a new upload to arrive. */
const UNUSED_FOR_MS = 5 * 60_000;

/** Every asset id mentioned in a piece of JSON or HTML. */
export const assetIdsIn = (text) => new Set([...text.matchAll(LINK)].map((match) => match[1]));

/** Reads "bytes=0-99". Null means the whole file, false one that can't be served. */
export function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start < size && start <= end ? { start, end } : false;
}

export function createAssetStore({ now = Date.now } = {}) {
  const files = new Map();

  return {
    has: (id) => files.has(id),

    add(body, type) {
      const id = createHash('sha256').update(body).digest('hex').slice(0, 40);
      const safeType = SAFE_TYPE.test(type) ? type : 'application/octet-stream';
      files.set(id, { body, type: safeType, addedAt: now() });
      return id;
    },

    /** Forgets files that no quiz refers to any more. */
    clean(isUsed) {
      for (const [id, file] of files) {
        if (!isUsed(id) && now() - file.addedAt > UNUSED_FOR_MS) files.delete(id);
      }
    },

    serve(request, response, id) {
      const file = files.get(id);
      if (!file) {
        response.statusCode = 404;
        response.end();
        return;
      }
      const size = file.body.length;
      const range = parseRange(request.headers.range, size);
      response.setHeader('Accept-Ranges', 'bytes');
      if (range === false) {
        response.statusCode = 416;
        response.setHeader('Content-Range', `bytes */${size}`);
        response.end();
        return;
      }
      response.setHeader('Content-Type', file.type);
      response.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
      response.setHeader('X-Content-Type-Options', 'nosniff');
      // An SVG opened on its own must not run scripts as if it were QNAHUT.
      response.setHeader(
        'Content-Security-Policy',
        "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:",
      );
      if (range) {
        response.statusCode = 206;
        response.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
      }
      const body = range ? file.body.subarray(range.start, range.end + 1) : file.body;
      response.setHeader('Content-Length', body.length);
      response.end(request.method === 'HEAD' ? undefined : body);
    },
  };
}
