import {
  ArrowLeftRight,
  Brain,
  Clapperboard,
  Code2,
  Eye,
  Film,
  Flag,
  Ghost,
  Gift,
  Grid3x3,
  HelpCircle,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  Link2,
  ListChecks,
  ListOrdered,
  LoaderPinwheel,
  Maximize2,
  Music,
  Ruler,
  Shuffle,
  Table2,
  Timer,
  Trophy,
  Type,
  ZoomOut,
} from 'lucide-react';
import { inputsProblem } from '../../live/inputs.js';
import { PRESETS, presetProblem, startPreset } from '../../live/presets.js';
import { createQuestion } from '../../utils/quizFactory.js';

const games = (label, list) => ({
  label,
  kinds: list.map(([preset, icon]) => ({
    key: `preset:${preset}`,
    name: PRESETS[preset].name,
    about: PRESETS[preset].about,
    icon,
  })),
});

/** Everything that can be added, in the groups the gallery shows. */
export const KIND_GROUPS = [
  {
    label: 'Questions',
    kinds: [
      { key: 'text', name: 'Text', icon: Type },
      { key: 'image', name: 'Picture', icon: ImageIcon },
      { key: 'video', name: 'Video or YouTube', icon: Film },
    ],
  },
  games('Word games', [
    ['choice', ListChecks],
    ['connect', Link2],
    ['whoami', HelpCircle],
    ['crossword', Table2],
    ['scramble', Shuffle],
    ['match', ArrowLeftRight],
    ['order', ListOrdered],
  ]),
  games('Pictures, films and sounds', [
    ['blur', Eye],
    ['zoom', ZoomOut],
    ['tiles', LayoutGrid],
    ['shadow', Ghost],
    ['memory', Brain],
    ['film', Clapperboard],
    ['sound', Music],
  ]),
  games('Party games', [
    ['rapid', Timer],
    ['grid', Grid3x3],
    ['top', Trophy],
    ['closest', Ruler],
    ['wheel', LoaderPinwheel],
    ['boxes', Gift],
  ]),
  {
    label: 'Slides without points',
    kinds: [
      { key: 'round-header', name: 'Round title', icon: Flag },
      { key: 'info', name: 'Message', icon: Info },
      { key: 'image-slide', name: 'Full picture', icon: Maximize2 },
    ],
  },
  {
    label: 'For coders',
    kinds: [{ key: 'html', name: 'Your own HTML', icon: Code2 }],
  },
];

/** Older types, offered only as a change to an existing question. */
export const EXTRA_KINDS = [
  { key: 'image-only', name: 'Picture without text', icon: ImageIcon },
  { key: 'video-only', name: 'Video without text', icon: Film },
];

const KINDS = Object.fromEntries(
  [...KIND_GROUPS.flatMap(({ kinds }) => kinds), ...EXTRA_KINDS].map((kind) => [kind.key, kind]),
);

export const kindKey = (item) => (item.preset ? `preset:${item.preset}` : item.type);
export const kindOf = (item) => KINDS[kindKey(item)] || KINDS.html;

const isVideo = (type) => type.startsWith('video');
export const hasMedia = (type) =>
  ['image', 'video', 'image-only', 'video-only', 'image-slide'].includes(type);
/** Items whose words are typed straight onto the slide. */
export const hasSlideText = (item) =>
  ['text', 'image', 'video', 'round-header', 'info'].includes(item.type);

export function createItem(key, { round, roundName, timer, modes }) {
  const base = { timer, round, roundName, ...(modes && { modes }) };
  if (key.startsWith('preset:')) return createQuestion({ ...base, ...startPreset(key.slice(7)) });
  if (key === 'round-header') return createQuestion({ type: key, text: `Round ${round}`, round });
  return createQuestion({ ...base, type: key, fullscreenMedia: key === 'image-slide' });
}

/** The fields to change so that `item` becomes another kind. */
export function changeKind(item, key) {
  if (key.startsWith('preset:')) return startPreset(key.slice(7));
  // Leaving a game: its question, answer and data make no sense elsewhere.
  const cleared = item.preset ? { preset: '', data: null, text: '', answer: '' } : {};
  // A picture can't stay attached to a video question, or the reverse.
  const media = isVideo(key) === isVideo(item.type) ? {} : { mediaData: null, mediaLabel: '' };
  const isSlide = ['round-header', 'info', 'image-slide'].includes(key);
  return { ...cleared, ...media, type: key, isSlide };
}

/** What is still missing, or an empty string when the item is ready to play. */
export function itemProblem(item) {
  if (item.preset) return presetProblem(item);
  if (item.type === 'html') {
    return item.htmlContent.trim() ? inputsProblem(item.inputs) : 'Write the HTML.';
  }
  if (hasSlideText(item) && !item.text.trim()) {
    return item.isSlide ? 'Write a title.' : 'Write the question.';
  }
  if (hasMedia(item.type) && !item.mediaData && !item.mediaLabel) {
    return isVideo(item.type) ? 'Add a video.' : 'Add a picture.';
  }
  return '';
}

/** The first words of someone's own HTML, without its styles and scripts. */
function htmlWords(html) {
  const words = html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return words.length > 60 ? `${words.slice(0, 60)}…` : words;
}

/** A few words that name the item, on its thumbnail and to screen readers. */
export function itemName(item) {
  if (item.type === 'html' && !item.preset && !item.text) {
    return htmlWords(item.htmlContent) || kindOf(item).name;
  }
  return item.text?.trim() || item.mediaLabel || kindOf(item).name;
}

const pairLine = ({ q, a }) => [q, a].filter(Boolean).join(/[?!.:]$/.test(q) ? ' ' : ': ');
const clueLine = ({ text }) => text?.trim() || 'Picture';
const CONTENTS = {
  clues: (list) => list.map(clueLine),
  items: (list) => list.map(clueLine),
  pairs: (list) => list.map(pairLine),
  columns: (list) => list.flatMap(({ name, cells }) => [name, ...cells.map(pairLine)]),
  topics: (list) => list.flatMap(({ text, questions = [] }) => [text, ...questions.map(pairLine)]),
};

/** Everything written inside a game, line by line, for the quiz master to look up. */
export function itemContents(item) {
  const preset = PRESETS[item.preset];
  if (!preset || !item.data) return [];
  const data = preset.clean(item.data);
  return preset.fields
    .flatMap(({ key, kind }) => (data[key] ? CONTENTS[kind]?.(data[key]) || [] : []))
    .filter(Boolean);
}
