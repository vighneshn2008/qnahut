/** Every picture in the demo quiz, drawn here so the package owes nothing to anyone. */

const picture = (width, height, body) =>
  `data:image/svg+xml;base64,${Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`,
  ).toString('base64')}`;

const fade = (id, from, to) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;

const times = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');

/** An onion dome standing on y, with its finial. */
const dome = (x, y, r) =>
  `<path d="M${x - r * 0.82} ${y}C${x - r * 1.35} ${y - r * 0.75} ${x - r * 0.7} ${y - r * 1.35} ${x} ${y - r * 1.95}C${x + r * 0.7} ${y - r * 1.35} ${x + r * 1.35} ${y - r * 0.75} ${x + r * 0.82} ${y}Z"/><path d="M${x - r * 0.05} ${y - r * 2.4}h${r * 0.1}v${r * 0.6}h-${r * 0.1}z"/>`;

/** A pointed arch standing on y. */
const arch = (x, y, w, h) =>
  `<path d="M${x - w / 2} ${y}v${-h * 0.55}Q${x - w / 2} ${y - h * 0.85} ${x} ${y - h}Q${x + w / 2} ${y - h * 0.85} ${x + w / 2} ${y - h * 0.55}V${y}Z"/>`;

function taj() {
  const minaret = (x) =>
    `<path d="M${x - 13} 520l4-270h18l4 270z"/><path d="M${x - 17} 340h34v8h-34zM${x - 15} 428h30v8h-30zM${x - 16} 250h32v8h-32z"/>${dome(x, 250, 13)}`;
  const building = `<g fill="#fff6ea">${minaret(300)}${minaret(980)}${minaret(390)}${minaret(890)}
    ${dome(640, 285, 82)}<path d="M575 275h130v45H575z"/>${dome(540, 322, 30)}${dome(740, 322, 30)}
    <path d="M470 322h340v198H470z"/><path d="M575 296h130v224H575z"/></g>
    <g fill="#c9a58c">${arch(640, 520, 88, 190)}</g>
    <g fill="#dcc0aa">${[520, 760].map((x) => arch(x, 414, 46, 76) + arch(x, 516, 46, 82)).join('')}</g>
    <path fill="#e9d8c8" d="M250 520h780v16H250z"/>`;
  return picture(
    1280,
    720,
    `<defs>${fade('sky', '#f7a072', '#ffe3b8')}</defs><path fill="url(#sky)" d="M0 0h1280v540H0z"/>
    <circle cx="960" cy="170" r="52" fill="#fff3d6"/>${building}
    <path fill="#3c7a57" d="M0 536h1280v184H0z"/><path fill="#8cc5c9" d="M560 536h160l120 184H440z"/>
    <path fill="#fff6ea" opacity=".5" d="M600 548h80l22 60-62 96-62-96z"/>
    <g fill="#24573d">${[470, 380, 260, 810, 900, 1020].map((x, i) => `<ellipse cx="${x}" cy="${590 + (i % 3) * 22}" rx="${16 + (i % 3) * 5}" ry="${46 + (i % 3) * 14}"/>`).join('')}</g>`,
  );
}

function charminar() {
  const tower = (x, w) =>
    `<path d="M${x - w / 2} 610V210h${w}v400z"/>${[210, 290, 380].map((y) => `<path d="M${x - w / 2 - 10} ${y}h${w + 20}v14h-${w + 20}z"/>`).join('')}<path d="M${x - w / 2 + 6} 160h${w - 12}v50h-${w - 12}z"/>${dome(x, 164, w * 0.46)}`;
  return picture(
    1280,
    720,
    `<defs>${fade('sky', '#2b4a80', '#f0a878')}</defs><path fill="url(#sky)" d="M0 0h1280v720H0z"/>
    <path fill="#6b4a5e" d="M0 560h200v-60h120v40h700v-60h130v40h130v90H0z"/>
    <g fill="#e2bd86">${tower(520, 38)}${tower(760, 38)}</g>
    <path fill="#f0d09a" d="M430 380h420v230H430z"/><g fill="#f0d09a">${tower(430, 58)}${tower(850, 58)}</g>
    <path fill="#f0d09a" d="M459 318h362v70H459z"/>
    <g fill="#8a5a3c">${times(9, (i) => arch(484 + i * 39, 378, 24, 46))}${arch(640, 610, 210, 214)}</g>
    <path fill="#5b3a30" d="M0 610h1280v110H0z"/>
    <g fill="#ffd98a">${times(14, (i) => `<circle cx="${50 + i * 91}" cy="${634 + (i % 2) * 14}" r="5"/>`)}</g>`,
  );
}

/** Dusk over a line of landmarks, for the wall behind the teams. */
function skyline() {
  const ground = 1010;
  const tower = (x, w, h) =>
    `<path d="M${x - w / 2} ${ground}l${w * 0.12}-${h}h${w * 0.76}l${w * 0.12} ${h}z"/>`;
  const palm = (x, h) =>
    `<path d="M${x - 5} ${ground}q14-${h / 2} 2-${h}h7q12 ${h / 2} 3 ${h}z"/>${[
      -75, -40, -5, 185, 220, 255,
    ]
      .map(
        (turn) =>
          `<path transform="translate(${x + 1} ${ground - h}) rotate(${turn})" d="M0 0q36-26 84 6-46-8-84 4z"/>`,
      )
      .join('')}`;
  const gopuram = (x) =>
    `${times(7, (i) => `<path d="M${x - 105 + i * 12} ${ground - 60 - i * 40}l8-34h${194 - i * 24}l8 34z"/>`)}<path d="M${x - 110} ${ground - 60}h220v60h-220z"/>${times(5, (i) => dome(x - 28 + i * 14, ground - 334, 6))}`;
  const tajMahal = (x) =>
    `${dome(x, 850, 58)}${dome(x - 74, 872, 22)}${dome(x + 74, 872, 22)}<path d="M${x - 120} 868h240v142h-240zM${x - 48} 846h96v164h-96z"/>${[-235, -170, 170, 235].map((at) => `${tower(x + at, 20, 190)}${dome(x + at, ground - 190, 10)}`).join('')}`;
  const charminarAt = (x) =>
    `${[-92, 92].map((at) => `${tower(x + at, 36, 250)}${dome(x + at, ground - 250, 17)}`).join('')}${[-44, 44].map((at) => `${tower(x + at, 22, 240)}${dome(x + at, ground - 240, 10)}`).join('')}<path fill-rule="evenodd" d="M${x - 92} ${ground - 160}h184v160h-52v-40q0-50-40-74-40 24-40 74v40h-52z"/>`;
  return picture(
    1920,
    1080,
    `<defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#052029"/><stop offset=".45" stop-color="#0b4350"/><stop offset=".74" stop-color="#2f7276"/><stop offset=".9" stop-color="#d9964a"/><stop offset="1" stop-color="#f2b45c"/></linearGradient></defs>
    <path fill="url(#dusk)" d="M0 0h1920v1080H0z"/><circle cx="1330" cy="560" r="70" fill="#ffe2a6" opacity=".9"/>
    <path fill="#3b7f82" opacity=".75" d="M0 850l170-110 120 60 210-190 190 170 150-80 220 150 210-120 180 100 220-160 250 170v240H0z"/>
    <g fill="#135663">${gopuram(330)}${tower(690, 62, 390)}${[90, 190, 280].map((at) => `<path d="M${664 - at / 30} ${ground - at}h${52 + at / 15}v9h-${52 + at / 15}z"/>`).join('')}${charminarAt(1560)}</g>
    <g fill="#0b3f4b">${tajMahal(960)}${palm(120, 230)}${palm(190, 170)}${palm(1790, 240)}${palm(1720, 180)}</g>
    <path fill="#062a34" d="M0 ${ground - 6}q480-22 960 0t960 0v90H0z"/>`,
  );
}

function wheel() {
  const spoke = (i) => {
    const thin = i % 2;
    return `<g transform="rotate(${i * 22.5})"><path d="${thin ? 'M-6-70h12v-170H-6z' : 'M-15-70-22-150-13-240h26l9-90 0 0-7 80z'}"/>${thin ? '' : '<circle cy="-155" r="29"/><circle cy="-155" r="15" fill="#9c6b43"/>'}</g>`;
  };
  return picture(
    1280,
    720,
    `<defs>${fade('wall', '#a87549', '#76492d')}</defs><path fill="url(#wall)" d="M0 0h1280v720H0z"/>
    <g stroke="#6b4129" stroke-width="5" opacity=".45">${[130, 290, 450, 610].map((y, i) => `<path d="M0 ${y}h1280M${160 + i * 40} ${y}v160M${1000 + i * 45} ${y}v160"/>`).join('')}</g>
    <g transform="translate(652 372)" opacity=".35"><circle r="312"/></g>
    <g transform="translate(640 360)"><circle r="308" fill="#dcae78"/><circle r="284" fill="#b98455"/>
    <g fill="#e8c08e">${times(48, (i) => `<circle r="7" transform="rotate(${i * 7.5}) translate(0 -296)" fill="#8f5f3b"/>`)}</g>
    <circle r="240" fill="#7d5033"/><g fill="#e3b681">${times(16, spoke)}</g>
    <circle r="78" fill="#dcae78"/><circle r="52" fill="#a87549"/><circle r="28" fill="#e8c08e"/></g>`,
  );
}

function rickshaw() {
  const tyre = (x) =>
    `<circle cx="${x}" cy="545" r="58" fill="#23272e"/><circle cx="${x}" cy="545" r="28" fill="#c9d2d8"/><circle cx="${x}" cy="545" r="10" fill="#23272e"/>`;
  return picture(
    1280,
    720,
    `<path fill="#bfe6ea" d="M0 0h1280v720H0z"/><path fill="#f2dcb3" d="M0 220h330v380H0zM930 160h350v440H930z"/>
    <path fill="#d98d6a" d="M60 300h90v110H60zM200 300h90v110h-90zM1000 250h90v120h-90zM1140 250h90v120h-90z"/>
    <path fill="#6d7580" d="M0 590h1280v130H0z"/><path fill="#fff" opacity=".7" d="M90 650h160v10H90zM480 650h160v10H480zM870 650h160v10H870z"/>
    <path fill="#ffc61a" d="M330 330q0-140 150-148h260q92 6 134 120l24 48H330z"/>
    <path fill="#dff4f7" d="M764 232q54 16 82 104h-82z"/><path fill="#33404a" d="M400 330h320v110H400z"/>
    <path fill="#1f9d55" d="M330 330h70v110h340V336h30l110 14q66 44 66 140v40H330z"/>
    <path fill="#17804a" d="M330 476h616v22H330z"/><path fill="#6b3f2a" d="M420 384h110v66H420z"/>
    <path fill="none" stroke="#23272e" stroke-width="12" stroke-linecap="round" d="M770 330l-34 74 44 14"/>
    <circle cx="922" cy="430" r="24" fill="#fff2b0" stroke="#d6dde2" stroke-width="7"/>
    <path fill="#17804a" d="M806 512q60-62 128 0v24H806z"/>${tyre(440)}${tyre(870)}`,
  );
}

function mountains() {
  return picture(
    1920,
    1080,
    `<defs>${fade('sky', '#1d2f63', '#ffb37a')}${fade('far', '#8d83b5', '#d99a9b')}${fade('near', '#2c3f6e', '#1b2748')}</defs>
    <path fill="url(#sky)" d="M0 0h1920v1080H0z"/><circle cx="1290" cy="560" r="96" fill="#fff0cf"/>
    <path fill="url(#far)" d="M0 720l210-190 130 90 260-330 210 240 130-110 230 210 190-170 260 220 300-240v640H0z"/>
    <path fill="#fff4ea" d="M600 290l-118 150 60-18 40 34 44-40 60 30 40-26zM940 420l-70 62 48-6 30 22 34-24 40 14zM1360 460l-78 70 50-10 34 22 40-20 48 14z"/>
    <path fill="#5a5f94" d="M0 860l280-190 220 130 300-220 260 210 240-150 300 190 320-180v430H0z"/>
    <path fill="url(#near)" d="M0 960l340-130 360 110 330-150 380 150 510-140v280H0z"/>`,
  );
}

/** Clue cards: one big symbol on a plain ground. */
const symbol = (character) =>
  picture(
    600,
    400,
    `<path fill="#fff1d6" d="M0 0h600v400H0z"/><text x="300" y="285" font-size="240" text-anchor="middle">${character}</text>`,
  );

const badge = (ground, body) =>
  picture(256, 256, `<path fill="${ground}" d="M0 0h256v256H0z"/>${body}`);

const owl = badge(
  '#24306b',
  `<circle cx="196" cy="56" r="26" fill="#ffe9a8"/><path fill="#c98a52" d="M58 74l34 18h72l34-18v96q0 62-70 62t-70-62z"/><circle cx="98" cy="122" r="30" fill="#fff"/><circle cx="158" cy="122" r="30" fill="#fff"/><circle cx="98" cy="122" r="13"/><circle cx="158" cy="122" r="13"/><path fill="#ffb52e" d="M116 142h24l-12 24z"/><path fill="#f0c896" d="M96 180q32-22 64 0-4 36-32 38-28-2-32-38z"/>`,
);

const umbrella = badge(
  '#2f86a6',
  `<g stroke="#d7f1fb" stroke-width="7" stroke-linecap="round"><path d="M44 30l-10 26M98 20l-8 22M206 26l-10 26M232 84l-10 26M26 96l-10 26M150 16l-6 16"/></g><path fill="#f2467d" d="M34 142a94 94 0 0 1 188 0q-16-18-32 0-16-18-31 0-15-18-31 0-16-18-31 0-16-18-31 0-16-18-32 0z"/><path fill="none" stroke="#fff8ec" stroke-width="10" stroke-linecap="round" d="M128 142v72q0 20 20 20t20-20"/>`,
);

const tea = badge(
  '#f0b75a',
  `<g fill="none" stroke="#fff8ec" stroke-width="9" stroke-linecap="round"><path d="M100 82q-14-20 0-38t0-32M152 82q-14-20 0-38t0-32"/></g><path fill="#fff" opacity=".75" d="M76 98h104l-14 132H90z"/><path fill="#a8592a" d="M80 124h96l-11 100H91z"/><path fill="#c97a42" d="M80 124h96l-2 16H82z"/>`,
);

const player = badge(
  '#0f766e',
  `<path fill="#ffb52e" d="M28 256q8-74 100-74t100 74z"/><path fill="#9c6240" d="M106 150h44v44q-22 18-44 0z"/><ellipse cx="128" cy="116" rx="48" ry="56" fill="#b87850"/><path fill="#1c1720" d="M76 112q-6-70 52-70t52 70q-10-30-28-38-40 14-76 38z"/><circle cx="110" cy="118" r="6"/><circle cx="146" cy="118" r="6"/><path fill="none" stroke="#5c2f20" stroke-width="5" stroke-linecap="round" d="M108 144q20 16 40 0"/>`,
);

/** The Taj Mahal against the evening sun, kept simple so it reads when small. */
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

export const PICTURES = {
  taj: taj(),
  charminar: charminar(),
  wheel: wheel(),
  rickshaw: rickshaw(),
  mountains: mountains(),
  elephant: symbol('🐘'),
  horse: symbol('🐎'),
  owl,
  umbrella,
  tea,
  player,
  logo: tajLogo(),
  background: skyline(),
};
