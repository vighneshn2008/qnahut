import {
  Code2,
  Eye,
  Film,
  Flag,
  Grid3x3,
  HelpCircle,
  Image as ImageIcon,
  Info,
  Link2,
  ListOrdered,
  Maximize2,
  Music,
  Timer,
  Type,
} from 'lucide-react';
import { PRESETS, presetProblem, startPreset } from '../../live/presets.js';
import { createQuestion } from '../../utils/quizFactory.js';

/** Everything that can be added, in the groups the gallery shows. */
export const KIND_GROUPS = [
  {
    label: 'Questions',
    kinds: [
      { key: 'text', name: 'Text', icon: Type },
      { key: 'image', name: 'Picture', icon: ImageIcon },
      { key: 'video', name: 'Video', icon: Film },
    ],
  },
  {
    label: 'Ready-made games',
    kinds: [
      ['connect', Link2],
      ['whoami', HelpCircle],
      ['blur', Eye],
      ['sound', Music],
      ['order', ListOrdered],
      ['rapid', Timer],
      ['grid', Grid3x3],
    ].map(([preset, icon]) => ({
      key: `preset:${preset}`,
      name: PRESETS[preset].name,
      about: PRESETS[preset].about,
      icon,
    })),
  },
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
  if (item.type === 'html') return item.htmlContent.trim() ? '' : 'Write the HTML.';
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
