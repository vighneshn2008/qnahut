import { inputsData } from './inputs.js';
import { PRESETS } from './presets.js';
import bridge from './qnahut.js?raw';
import baseCss from './frame.css?raw';
import presetCss from './templates/preset.css?raw';
import presetJs from './templates/preset.js?raw';
import blur from './templates/blur.html?raw';
import connect from './templates/connect.html?raw';
import grid from './templates/grid.html?raw';
import order from './templates/order.html?raw';
import rapid from './templates/rapid.html?raw';
import sound from './templates/sound.html?raw';
import whoami from './templates/whoami.html?raw';
import boxes from './templates/boxes.html?raw';
import choice from './templates/choice.html?raw';
import closest from './templates/closest.html?raw';
import crossword from './templates/crossword.html?raw';
import film from './templates/film.html?raw';
import match from './templates/match.html?raw';
import memory from './templates/memory.html?raw';
import scramble from './templates/scramble.html?raw';
import shadow from './templates/shadow.html?raw';
import tiles from './templates/tiles.html?raw';
import top from './templates/top.html?raw';
import wheel from './templates/wheel.html?raw';
import zoom from './templates/zoom.html?raw';
import unboundedUrl from '@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2?url';
import onestUrl from '@fontsource-variable/onest/files/onest-latin-wght-normal.woff2?url';

const TEMPLATES = {
  blur,
  connect,
  grid,
  order,
  rapid,
  sound,
  whoami,
  boxes,
  choice,
  closest,
  crossword,
  film,
  match,
  memory,
  scramble,
  shadow,
  tiles,
  top,
  wheel,
  zoom,
};

/** True for HTML that wants the scoring link, and so gets a frame of its own. */
export function usesFrame(question) {
  if (question?.type !== 'html') return false;
  if (question.preset) return true;
  return /\bqnahut\.|\sdata-(step|answer|host)\b/.test(question.htmlContent || '');
}

const COLOURS = {
  void: 'bgVoid',
  panel: 'bgPanel',
  raised: 'bgRaised',
  text: 'textPrimary',
  muted: 'textMuted',
  accent: 'accentPrimary',
  danger: 'accentSecondary',
  success: 'accentSuccess',
};

/** Theme values come from files people share, so they can't be allowed to break out. */
const cssValue = (value) => String(value).replace(/[<>{};]/g, '');

function themeCss(theme) {
  const colours = Object.entries(COLOURS).map(
    ([name, key]) => `--${name}:${cssValue(theme.colors[key])}`,
  );
  return `:root{${colours.join(';')};--font-display:${cssValue(theme.fonts.display)};--font-body:${cssValue(theme.fonts.body)}}`;
}

/** The web fonts the page itself loads for the other themes. */
function webFontImports() {
  return [...document.styleSheets]
    .flatMap((sheet) => {
      try {
        return [...sheet.cssRules];
      } catch {
        return []; // a stylesheet from elsewhere, which can't be read
      }
    })
    .filter((rule) => rule.href?.startsWith('https://fonts.googleapis.com/'))
    .map((rule) => `@import url("${rule.href}");`)
    .join('');
}

let fontsPromise = null;

/** The built-in fonts, read once. A sandboxed frame may not fetch them itself. */
export function loadFrameFonts() {
  fontsPromise ??= Promise.all(
    [
      ['Unbounded Variable', unboundedUrl],
      ['Onest Variable', onestUrl],
    ].map(async ([family, url]) => ({
      family,
      buffer: await (await fetch(url)).arrayBuffer(),
    })),
  ).catch(() => []);
  return fontsPromise;
}

export function buildFrameDocument({ question, theme, role, view, preview = false }) {
  const { preset, text, answer, pointsCorrect, pointsWrong } = question;
  // Rows the host left empty are kept in the form but never shown.
  const data = PRESETS[preset]?.clean(question.data) ?? inputsData(question.inputs);
  const boot = JSON.stringify({
    role,
    preview,
    view,
    data,
    question: { id: question.id, text, answer, points: pointsCorrect, wrong: pointsWrong },
  }).replace(/</g, '\\u003c');
  const extras = preset ? `<style>${presetCss}</style><script>${presetJs}</script>` : '';
  const body = preset
    ? TEMPLATES[preset] || '<h1>Unknown question type</h1>'
    : question.htmlContent;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${webFontImports()}</style><style>${themeCss(theme)}${baseCss}</style><script type="application/json" id="qnahut-boot">${boot}</script><script>${bridge}</script>${extras}</head><body>${body}</body></html>`;
}
