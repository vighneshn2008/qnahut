import JSZip from 'jszip';
import { DEFAULT_THEME } from '../data/defaultTheme.js';
import { createEmptyQuiz } from './quizFactory.js';
import { uid } from './id.js';
import { finishQuestions, finishTeams, finishTheme } from './writtenQuiz.js';

const MIME_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
};

function extensionFromDataUrl(dataUrl) {
  const match = /^data:([^;]+);base64,/.exec(dataUrl || '');
  const mime = match?.[1] || '';
  if (mime.includes('png')) return 'png';
  if (mime.includes('gif')) return 'gif';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('svg')) return 'svg';
  if (mime.includes('mp4')) return 'mp4';
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('quicktime')) return 'mov';
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  return 'bin';
}

function dataUrlToBase64Body(dataUrl) {
  const commaIndex = dataUrl.indexOf(',');
  return commaIndex === -1 ? dataUrl : dataUrl.slice(commaIndex + 1);
}

function isRemoteUrl(value) {
  return typeof value === 'string' && /^(https?:\/\/|\/\/)/i.test(value);
}

/**
 * Bundles everything needed to fully reproduce a quiz elsewhere — the
 * questions/slides/settings, the current theme, the logo, and every
 * uploaded image/video — into a single .zip "package".
 */
export function packQuiz(quiz, theme) {
  const zip = new JSZip();
  const media = zip.folder('media');
  // Packages get shared, so secrets and live-session details stay behind.
  const {
    hostPassword: _password,
    passwordHash: _hash,
    remoteEpoch: _remoteEpoch,
    accessToken: _token,
    syncRevision: _revision,
    buzzerEpoch: _epoch,
    buzzer: _buzzer,
    live: _live,
    savedLive: _savedLive,
    tables: _tables,
    ...shareable
  } = quiz;

  const questions = quiz.questions.map((q) => {
    const clean = { ...q };
    if (q.mediaData && !isRemoteUrl(q.mediaData)) {
      const ext = extensionFromDataUrl(q.mediaData);
      const filename = `${q.id}.${ext}`;
      media.file(filename, dataUrlToBase64Body(q.mediaData), { base64: true });
      clean.mediaData = null;
      clean.mediaFile = `media/${filename}`;
    }
    return clean;
  });

  let logoFile = null;
  let logoDataUrl = quiz.logoDataUrl;
  if (quiz.logoDataUrl && !isRemoteUrl(quiz.logoDataUrl)) {
    const ext = extensionFromDataUrl(quiz.logoDataUrl);
    logoFile = `media/logo.${ext}`;
    media.file(`logo.${ext}`, dataUrlToBase64Body(quiz.logoDataUrl), { base64: true });
    logoDataUrl = null;
  }

  const manifest = {
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    quiz: { ...shareable, questions, logoDataUrl, logoFile },
    theme: theme || DEFAULT_THEME,
  };

  zip.file('quiz.json', JSON.stringify(manifest, null, 2), { compression: 'DEFLATE' });
  return zip;
}

/** Zip entries carry no MIME type, so it comes from the file extension. */
async function entryToDataUrl(entry) {
  const extension = entry.name.split('.').pop().toLowerCase();
  const type = MIME_TYPES[extension] || 'application/octet-stream';
  return `data:${type};base64,${await entry.async('base64')}`;
}

/** The same data with every "media/…" name replaced by that file, or by null without one. */
async function withFiles(value, find) {
  if (typeof value === 'string') return /^media\//i.test(value) ? find(value) : value;
  if (Array.isArray(value)) return Promise.all(value.map((item) => withFiles(item, find)));
  if (!value || typeof value !== 'object') return value;
  const entries = Object.entries(value).map(async ([k, v]) => [k, await withFiles(v, find)]);
  return Object.fromEntries(await Promise.all(entries));
}

/** Reads a quiz file made by packQuiz, or one written by hand or by an AI. */
export async function importQuizPackage(file) {
  let zip = null;
  let folder = '';
  let manifest;
  if (file.name?.toLowerCase().endsWith('.json') || file.type === 'application/json') {
    manifest = JSON.parse(await file.text());
  } else {
    zip = await JSZip.loadAsync(file);
    // Zipping a folder puts everything one level down.
    const manifestEntry = zip.file('quiz.json') || zip.file(/^[^/]+\/quiz\.json$/)[0];
    if (!manifestEntry) throw new Error('That file is not a QNAHUT quiz package.');
    folder = manifestEntry.name.slice(0, -'quiz.json'.length);
    manifest = JSON.parse(await manifestEntry.async('string'));
  }
  if (!manifest.quiz || typeof manifest.quiz !== 'object') {
    throw new Error('The package does not contain a valid quiz.');
  }
  if (!Array.isArray(manifest.quiz.questions)) {
    throw new Error('The package quiz has no valid running order.');
  }

  const isWritten = manifest.quiz.questions.some((q) => q && !q.id);
  const findFile = async (name) => {
    // A written quiz may name a video on the web.
    if (isRemoteUrl(name)) return name;
    const entry = zip?.file(folder + name);
    return entry ? entryToDataUrl(entry) : null;
  };

  const read = await Promise.all(
    manifest.quiz.questions.map(async (q) => {
      if (!q || typeof q !== 'object') throw new Error('The package contains an invalid question.');
      const item = q.id ? q : { ...q, data: await withFiles(q.data, findFile) };
      const mediaData = q.mediaFile && (await findFile(q.mediaFile));
      if (!mediaData) return item;
      const clean = { ...item, mediaData };
      delete clean.mediaFile;
      return clean;
    }),
  );
  const questions = finishQuestions(read);

  let logoDataUrl = null;
  if (manifest.quiz.logoFile && zip) {
    logoDataUrl = await findFile(manifest.quiz.logoFile);
  }

  const empty = createEmptyQuiz();
  const {
    accessToken: _token,
    syncRevision: _revision,
    passwordHash: _hash,
    remoteEpoch: _remoteEpoch,
    buzzerEpoch: _epoch,
    logoFile: _logoFile,
    live: _live,
    savedLive: _savedLive,
    tables: _tables,
    ...imported
  } = manifest.quiz;
  const given = finishTeams(Array.isArray(imported.teams) ? imported.teams : []);
  const teams = given.length > 0 ? given : empty.teams;
  const quiz = {
    ...empty,
    ...imported,
    // A new id, so an import never collides with a quiz already on the server.
    id: uid('quiz'),
    hostPassword: imported.hostPassword || '',
    modes: { ...empty.modes, ...imported.modes },
    teams: teams.map((team) => ({ ...team, score: Number(team.score) || 0, connected: false })),
    scoreEvents: Array.isArray(imported.scoreEvents) ? imported.scoreEvents : [],
    questions,
    currentQuestionIndex: Math.max(
      0,
      Math.min(Number(imported.currentQuestionIndex) || 0, questions.length - 1),
    ),
    timer: empty.timer,
    buzzer: empty.buzzer,
    logoDataUrl: imported.logoDataUrl || logoDataUrl,
  };

  return {
    quiz,
    theme: isWritten ? finishTheme(await withFiles(manifest.theme, findFile)) : manifest.theme,
  };
}
