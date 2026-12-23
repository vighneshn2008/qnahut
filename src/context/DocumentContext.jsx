import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { contentMark, coverOf } from '../state/document.js';
import { applyPrepared } from '../state/quizReducer.js';
import { desktop, lastChange, pickOpen, pickSave, readLink, writeLink } from '../utils/files.js';
import { recents, saved } from '../utils/library.js';
import { cleanMedia, embedMedia, restoreMedia } from '../utils/media.js';
import { importQuizPackage, packQuiz } from '../utils/quizPackage.js';
import * as storage from '../utils/storage.js';
import { endQuiz } from '../utils/sync.js';
import { useAsk } from './DialogContext.jsx';
import { useNavigation, VIEWS } from './NavigationContext.jsx';
import { prepareQuiz, useQuiz } from './QuizContext.jsx';

const DocumentContext = createContext(null);

/**
 * The open quiz as a document: which file it belongs to, whether it has unsaved
 * changes, and what happens on closing. The quiz being edited is always kept in
 * the browser too, so a crash or power cut loses nothing.
 */
export function DocumentProvider({ children }) {
  const { quiz, role, loadQuiz, reset } = useQuiz();
  const { setView } = useNavigation();
  const [entry, setEntry] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const ask = useAsk();

  const quizRef = useRef(quiz);
  quizRef.current = quiz;
  const entryRef = useRef(entry);
  const isHosting = role === 'host' && Boolean(quiz);
  const mark = useMemo(() => (isHosting ? contentMark(quiz) : null), [isHosting, quiz]);
  const isOwn = Boolean(entry) && entry.id === quiz?.id;
  const isDirty = isHosting && isOwn && mark !== entry.savedMark;
  const dirtyRef = useRef(isDirty);
  dirtyRef.current = isDirty;

  const remember = useCallback(async (next) => {
    entryRef.current = next;
    setEntry(next);
    if (next) await recents.put(next.id, next).catch(() => {});
  }, []);

  // A quiz picked up again by reloading the page brings its entry along.
  useEffect(() => {
    if (!isHosting || entryRef.current?.id === quiz.id) return undefined;
    let active = true;
    const { id, name } = quiz;
    recents
      .get(id)
      .catch(() => null)
      .then((known) => {
        if (!active || entryRef.current?.id === id) return;
        remember(known || { id, name, file: null, savedAt: null, savedMark: null });
      });
    return () => {
      active = false;
    };
  }, [isHosting, quiz, remember]);

  // The home page shows the newest name and look, even after a crash.
  useEffect(() => {
    if (!isHosting || !isOwn) return undefined;
    const timer = window.setTimeout(() => {
      const cover = coverOf(quizRef.current);
      const next = { ...entryRef.current, name: quizRef.current.name, unsaved: isDirty, cover };
      recents.put(next.id, next).catch(() => {});
    }, 600);
    return () => window.clearTimeout(timer);
  }, [isHosting, isOwn, isDirty, mark]);

  /** Puts a quiz on the desk. Its media is filed first, so it starts out light. */
  const open = useCallback(
    async (next, known, { isSaved = false } = {}) => {
      let ready = next;
      try {
        ready = applyPrepared(next, await prepareQuiz(next));
        await restoreMedia(ready);
      } catch {
        // The desk tries again by itself once the server answers.
      }
      if (isSaved) await saved.put(ready.id, ready).catch(() => {});
      await remember({
        file: null,
        savedAt: null,
        ...known,
        id: ready.id,
        name: ready.name,
        openedAt: Date.now(),
        savedMark: isSaved ? contentMark(ready) : (known?.savedMark ?? null),
        cover: coverOf(ready),
      });
      loadQuiz(ready, { fresh: true });
      setView(VIEWS.HOST);
    },
    [loadQuiz, remember, setView],
  );

  const save = useCallback(
    async ({ as = false } = {}) => {
      const current = quizRef.current;
      const known = entryRef.current;
      if (!current || !known) return false;
      setError('');
      try {
        const file = (!as && known.file) || (await pickSave(current.name));
        if (!file) return false;
        setSaving(true);
        const full = await embedMedia(current);
        const blob = await packQuiz(full, full.theme).generateAsync({ type: 'blob' });
        const modified = await writeLink(file, blob);
        await saved.put(current.id, current);
        await remember({
          ...known,
          name: current.name,
          file: file.download ? null : { ...file, modified },
          savedAt: Date.now(),
          savedMark: contentMark(current),
          unsaved: false,
          cover: coverOf(current),
        });
        return true;
      } catch (problem) {
        setError(`The quiz was not saved. ${problem.message}`);
        return false;
      } finally {
        setSaving(false);
      }
    },
    [remember],
  );

  /** Forgets a quiz here. Its file, if it has one, stays where it is. */
  const forget = useCallback(async (id) => {
    await Promise.all([storage.removeQuiz(id), recents.remove(id), saved.remove(id)]);
    const kept = await Promise.all([storage.allQuizzes(), saved.all(), recents.all()]);
    await cleanMedia(kept);
  }, []);

  /** Closes the open quiz, asking first if needed. False means it stayed open. */
  const close = useCallback(async () => {
    const id = quizRef.current?.id;
    if (!id || role !== 'host') return true;
    const known = entryRef.current;
    let discard = false;
    const { name, teams } = quizRef.current;
    const playing = teams.filter((team) => team.connected).length;
    const who = playing === 1 ? '1 team is' : `${playing} teams are`;
    const note =
      playing > 0 &&
      `${who} still connected. They’ll see that the quiz ended, and keep their place for 3 minutes in case you open it again.`;
    if (dirtyRef.current) {
      const choice = await ask({
        title: `Save your changes to “${name}”?`,
        text: 'If you don’t save, everything since the last save is lost, scores included.',
        note,
        choices: [
          { key: 'save', label: 'Save' },
          { key: 'discard', label: 'Don’t save' },
        ],
      });
      if (!choice) return false;
      if (choice === 'save' && !(await save())) return false;
      discard = choice === 'discard';
    } else if (playing > 0) {
      const choices = [{ key: 'close', label: 'Close quiz' }];
      if (!(await ask({ title: `Close “${name}”?`, text: note, choices }))) return false;
    }
    await endQuiz(id);
    await reset();
    entryRef.current = null;
    setEntry(null);
    const { savedAt } = (await recents.get(id).catch(() => null)) || known || {};
    if (!savedAt) await forget(id).catch(() => {});
    else if (discard) {
      const last = await saved.get(id);
      if (last) await storage.saveQuiz(last);
      await recents.put(id, {
        ...known,
        unsaved: false,
        cover: last ? coverOf(last) : known.cover,
      });
    }
    return true;
  }, [ask, forget, reset, role, save]);

  const closeRef = useRef(close);
  closeRef.current = close;

  const openLink = useCallback(
    async (link) => {
      const { file, modified } = await readLink(link);
      const { quiz: read, theme } = await importQuizPackage(file);
      // The same file keeps its place, its password and its teams' phones.
      const all = await recents.all().catch(() => []);
      let known = null;
      for (const other of all) {
        if (link.path && other.file?.path === link.path) known = other;
        if (link.handle && (await other.file?.handle?.isSameEntry(link.handle))) known = other;
      }
      const before = known && (await storage.loadQuiz(known.id));
      if (known?.unsaved && before) {
        await open(before, known);
        return;
      }
      const linked = link.path || link.handle ? { ...link, modified } : null;
      await open(
        {
          ...read,
          theme: theme || read.theme,
          ...(known && { id: known.id }),
          passwordHash: before?.passwordHash || '',
          buzzerEpoch: before?.buzzerEpoch || 0,
        },
        { ...known, file: linked, savedAt: Date.now() },
        { isSaved: true },
      );
    },
    [open],
  );

  const actions = useMemo(() => {
    /** Runs `task` once the open quiz is out of the way. */
    async function after(task) {
      setError('');
      if (!(await closeRef.current())) return;
      try {
        await task();
      } catch (problem) {
        setError(problem.message || 'That quiz could not be opened.');
      }
    }

    return {
      openNew: (next) => after(() => open(next)),
      openDemo: () =>
        after(async () => {
          const response = await fetch('/demo.qnahutpkg.zip');
          if (!response.ok) throw new Error('The demo could not be opened.');
          const { quiz: demo, theme } = await importQuizPackage(await response.blob());
          // Always the same id, so phones that joined the demo find it again.
          await open({ ...demo, theme, id: 'quiz-demo' }, null, { isSaved: true });
        }),
      openFile: async (given) => {
        const link = given || (await pickOpen().catch(() => null));
        if (link) await after(() => openLink(link));
      },
      openRecent: (known) =>
        after(async () => {
          const changed = !known.unsaved && known.file && (await lastChange(known.file));
          if (changed && changed !== known.file.modified) {
            await openLink(known.file);
            return;
          }
          const kept = await storage.loadQuiz(known.id);
          if (kept) {
            // Saved before 2.0.1, so there is no earlier save to compare it with.
            await open(kept, known, { isSaved: known.savedMark === undefined });
          } else if (known.file) await openLink(known.file);
          else throw new Error('That quiz is no longer on this computer.');
        }),
      closeQuiz: async () => {
        if (!(await closeRef.current())) return false;
        setView(VIEWS.HOME);
        return true;
      },
      clearError: () => setError(''),
    };
  }, [open, openLink, setView]);

  // Ctrl+S saves and Ctrl+Shift+S saves a copy, wherever the cursor is.
  useEffect(() => {
    if (!isHosting) return undefined;
    function handleKey(event) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      // Lets a field that saves on leaving hand over its text first.
      document.activeElement?.blur();
      window.setTimeout(() => save({ as: event.shiftKey }), 50);
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isHosting, save]);

  // The desktop window asks before it closes, and hands over files opened from Windows.
  useEffect(() => desktop?.setQuizState({ open: isHosting, dirty: isDirty }), [isHosting, isDirty]);
  const openFileRef = useRef(actions.openFile);
  openFileRef.current = actions.openFile;
  useEffect(() => {
    if (!desktop) return undefined;
    const stopClose = desktop.onCloseRequest(async () => {
      if (await closeRef.current()) desktop.closeNow();
    });
    const stopOpen = desktop.onOpenFile((link) => openFileRef.current(link));
    desktop.ready();
    return () => {
      stopClose();
      stopOpen();
    };
  }, []);

  const value = useMemo(
    () => ({ entry, isDirty, saving, error, save, forget, ...actions }),
    [entry, isDirty, saving, error, save, forget, actions],
  );

  return <DocumentContext.Provider value={value}>{children}</DocumentContext.Provider>;
}

export function useDocument() {
  const context = useContext(DocumentContext);
  if (!context) throw new Error('useDocument must be used within a DocumentProvider');
  return context;
}
