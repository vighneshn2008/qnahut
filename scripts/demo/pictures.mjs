import { readFileSync } from 'node:fs';

const picture = (width, height, body) =>
  `data:image/svg+xml;base64,${Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`,
  ).toString('base64')}`;

const fade = (id, from, to) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;

/** An onion dome standing on y, with its finial. */
const dome = (x, y, r) =>
  `<path d="M${x - r * 0.82} ${y}C${x - r * 1.35} ${y - r * 0.75} ${x - r * 0.7} ${y - r * 1.35} ${x} ${y - r * 1.95}C${x + r * 0.7} ${y - r * 1.35} ${x + r * 1.35} ${y - r * 0.75} ${x + r * 0.82} ${y}Z"/><path d="M${x - r * 0.05} ${y - r * 2.4}h${r * 0.1}v${r * 0.6}h-${r * 0.1}z"/>`;

/** A pointed arch standing on y. */
const arch = (x, y, w, h) =>
  `<path d="M${x - w / 2} ${y}v${-h * 0.55}Q${x - w / 2} ${y - h * 0.85} ${x} ${y - h}Q${x + w / 2} ${y - h * 0.85} ${x + w / 2} ${y - h * 0.55}V${y}Z"/>`;

function tajLogo() {
  const minaret = (x) =>
    `<path d="M${x - 8} 204l3-94h10l3 94z"/><path d="M${x - 10} 142h20v6h-20zM${x - 9} 108h18v6h-18z"/>${dome(x, 110, 8)}`;
  return picture(
    256,
    256,
    `<defs>${fade('sun', '#ffc247', '#f2622e')}</defs><circle cx="128" cy="128" r="122" fill="url(#sun)"/>
    <g fill="#fffaf0">${minaret(44)}${minaret(212)}${dome(128, 116, 36)}<path d="M98 112h60v24H98z"/>
    ${dome(80, 132, 13)}${dome(176, 132, 13)}<path d="M64 130h128v74H64zM102 122h52v82h-52zM28 202h200v12H28z"/></g>
    <g fill="#c2472a">${arch(128, 204, 36, 68)}${arch(82, 204, 20, 42)}${arch(174, 204, 20, 42)}</g>`,
  );
}

const badge = (ground, body) =>
  picture(256, 256, `<path fill="${ground}" d="M0 0h256v256H0z"/>${body}`);

const tea = badge(
  '#f0b75a',
  `<g fill="none" stroke="#fff8ec" stroke-width="9" stroke-linecap="round"><path d="M100 82q-14-20 0-38t0-32M152 82q-14-20 0-38t0-32"/></g><path fill="#fff" opacity=".75" d="M76 98h104l-14 132H90z"/><path fill="#a8592a" d="M80 124h96l-11 100H91z"/><path fill="#c97a42" d="M80 124h96l-2 16H82z"/>`,
);

const photo = (name) =>
  `data:image/jpeg;base64,${readFileSync(new URL(`./photos/${name}.jpg`, import.meta.url)).toString('base64')}`;

/** Who took each photo is in photos/CREDITS.md, and on the quiz's last slide. */
export const PICTURES = {
  taj: photo('taj-mahal'),
  charminar: photo('charminar'),
  wheel: photo('konark-wheel'),
  chariot: photo('stone-chariot'),
  hawaMahal: photo('hawa-mahal'),
  rickshaw: photo('rickshaw'),
  mountains: photo('mountains'),
  elephant: photo('elephant'),
  horse: photo('horse'),
  owl: photo('owl'),
  umbrella: photo('umbrella'),
  tea,
  tiger: photo('tiger'),
  logo: tajLogo(),
  background: photo('palace'),
};

export const PHOTOGRAPHERS = [
  'abhinaba',
  'peddhapati',
  'siddarth varanasi',
  'foxypar4',
  'Noon Plastic',
  'BOMBMAN',
  'saamiblog',
  'Kamaljith',
  'Raghunath Thirumalaisamy',
  'mckaysavage',
  'Arian Zwegers',
  'Paul and Jill',
  'Dakiny',
  '~Pawsitive~Candie_N',
];
