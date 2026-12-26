import QRCode from 'qrcode';
import { createTeamStage } from '../components/stage/teamStage.js';
import { fitText, nameLines } from '../components/stage/type.js';
import { inkOn } from './colour.js';
import { cardLink } from './joinPage.js';
import { pdfOf } from './pdf.js';

/** A4 at 200 dots an inch. */
const WIDTH = 1654;
const HEIGHT = 2339;
const EDGE = 120;
const SCENE = { top: 200, height: 1000 };
const QR = 640;

const DISPLAY = "'Unbounded Variable', 'Arial Black', sans-serif";
const BODY = "'Onest Variable', system-ui, sans-serif";

const STEPS = [
  'Join the same Wi-Fi as the quiz.',
  'Scan this code with your phone.',
  'Type the quiz address. It’s on the big screen.',
];

const newCanvas = (width, height) =>
  Object.assign(document.createElement('canvas'), { width, height });

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('A picture for the cards is missing.'));
    image.src = src;
  });

/** The words of `text` on as many lines as they need. */
function wrap(ctx, text, room) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (lines.at(-1) && ctx.measureText(longer).width > room) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines;
}

/** The logo and the name, with their middle at `x`. */
function drawBrand(ctx, { logo, x, y, size, color }) {
  ctx.font = `800 ${size}px ${DISPLAY}`;
  const mark = size * 1.5;
  const width = mark + size * 0.3 + ctx.measureText('QNAHUT').width;
  ctx.drawImage(logo, x - width / 2, y - mark / 2, mark, mark);
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText('QNAHUT', x - width / 2 + mark + size * 0.3, y);
}

/** The 3D picture, which fades into the card at the top and the bottom. */
function drawScene(ctx, picture) {
  const scene = newCanvas(WIDTH, SCENE.height);
  const pen = scene.getContext('2d');
  pen.drawImage(picture, 0, 0, WIDTH, SCENE.height);
  pen.globalCompositeOperation = 'destination-in';
  const fade = pen.createLinearGradient(0, 0, 0, SCENE.height);
  fade.addColorStop(0, '#0000');
  fade.addColorStop(0.16, '#000');
  fade.addColorStop(0.84, '#000');
  fade.addColorStop(1, '#0000');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, WIDTH, SCENE.height);
  ctx.drawImage(scene, 0, SCENE.top);
}

function drawName(ctx, name, color) {
  const room = WIDTH - EDGE * 2;
  const lines = nameLines(ctx, name, { weight: 800, least: 96, room });
  const { size } = lines
    .map((line) => fitText(ctx, line, { weight: 800, most: 168, least: 60, room }))
    .reduce((best, line) => (line.size < best.size ? line : best));
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  const most = lines.length > 1 ? Math.min(size, 128) : size;
  lines.forEach((line, i) => {
    const { text } = fitText(ctx, line, { weight: 800, most, least: Math.min(60, most), room });
    ctx.fillText(text, WIDTH / 2, 1305 + (i - (lines.length - 1) / 2) * most * 1.12);
  });
}

function drawCard({ team, quizName, theme, logo, picture, qr }) {
  const { bgVoid, bgRaised, accentPrimary, textPrimary, textMuted } = theme.colors;
  const card = newCanvas(WIDTH, HEIGHT);
  const ctx = card.getContext('2d');
  ctx.textBaseline = 'middle';

  const ground = ctx.createRadialGradient(WIDTH / 2, 700, 100, WIDTH / 2, 900, 1500);
  ground.addColorStop(0, bgRaised);
  ground.addColorStop(1, bgVoid);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  drawScene(ctx, picture);
  drawBrand(ctx, { logo, x: WIDTH / 2, y: 140, size: 76, color: textPrimary });
  drawName(ctx, team.name, textPrimary);

  // The code to scan, in the frame of the big screen.
  const top = 1480;
  const pad = 26;
  ctx.save();
  ctx.shadowColor = accentPrimary;
  ctx.shadowBlur = 60;
  ctx.fillStyle = accentPrimary;
  ctx.fillRect(EDGE, top, QR + pad * 2, QR + pad * 2);
  ctx.restore();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(EDGE + 12, top + 12, QR + pad * 2 - 24, QR + pad * 2 - 24);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, EDGE + pad, top + pad, QR, QR);
  ctx.imageSmoothingEnabled = true;

  // And beside it, what to do.
  const left = EDGE + QR + pad * 2 + 70;
  const room = WIDTH - EDGE - left;
  ctx.textAlign = 'left';
  ctx.fillStyle = accentPrimary;
  ctx.font = `800 62px ${DISPLAY}`;
  ctx.fillText('Take your', left, top + 34);
  ctx.fillText('seat', left, top + 108);
  let y = top + 206;
  STEPS.forEach((step, i) => {
    ctx.font = `800 38px ${DISPLAY}`;
    ctx.fillStyle = accentPrimary;
    ctx.fillText(String(i + 1), left, y);
    ctx.font = `600 38px ${BODY}`;
    ctx.fillStyle = textPrimary;
    for (const line of wrap(ctx, step, room - 60)) {
      ctx.fillText(line, left + 60, y);
      y += 48;
    }
    y += 22;
  });

  const box = { height: 136, y: top + QR + pad * 2 - 136 };
  ctx.fillStyle = accentPrimary;
  ctx.beginPath();
  ctx.roundRect(left, box.y, room, box.height, 24);
  ctx.fill();
  ctx.fillStyle = inkOn(accentPrimary, bgVoid);
  ctx.font = `700 38px ${BODY}`;
  ctx.fillText('Team code', left + 34, box.y + box.height / 2);
  ctx.textAlign = 'right';
  fitText(ctx, team.code, { weight: 800, most: 80, least: 30, room: room - 290 });
  ctx.fillText(team.code, left + room - 34, box.y + box.height / 2 + 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = textMuted;
  const name = fitText(ctx, quizName, { weight: 600, most: 36, room: 800, font: BODY });
  ctx.fillText(name.text, EDGE, HEIGHT - 96);
  ctx.textAlign = 'right';
  ctx.font = `600 36px ${BODY}`;
  ctx.fillText('Powered by QNAHUT', WIDTH - EDGE, HEIGHT - 96);
  return card;
}

async function toJpeg(canvas) {
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.9);
  });
  if (!blob) throw new Error('The cards could not be drawn.');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { bytes, width: canvas.width, height: canvas.height };
}

/**
 * A card to stand on the table of each team, as a PDF of one A4 page a team: its players in
 * 3D, its name, and a QR code with its name and code. The quiz's address is not on it, since
 * that changes with the Wi-Fi.
 */
export async function makeTableCards({ quiz, theme }) {
  const { teams, name: quizName } = quiz;
  const [logo] = await Promise.all([
    loadImage(`${import.meta.env.BASE_URL}logo.png`),
    document.fonts.load(`800 64px ${DISPLAY}`),
    document.fonts.load(`600 38px ${BODY}`),
  ]);
  const { colors, effects } = theme;
  const stage = createTeamStage(newCanvas(WIDTH, SCENE.height), { colors, effects, still: true });
  try {
    stage.resize(WIDTH, SCENE.height);
    stage.setBackdrop(theme.backgroundImage);
    stage.setView('solo');
    const pages = [];
    for (const [look, team] of teams.entries()) {
      stage.setTeams([
        { ...team, look: team.look ?? look, hideScore: true, connected: true, buzzed: false },
      ]);
      const qr = newCanvas(QR, QR);
      await QRCode.toCanvas(qr, cardLink(team), {
        width: QR,
        margin: 1,
        errorCorrectionLevel: 'M',
      });
      const picture = await stage.picture();
      pages.push(await toJpeg(drawCard({ team, quizName, theme, logo, picture, qr })));
    }
    return pdfOf(pages);
  } finally {
    stage.dispose();
  }
}
