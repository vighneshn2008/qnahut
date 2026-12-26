import { createTryQuiz } from './quiz.js';
import { createRoom } from './room.js';

/** A memory like the browser's own, for one screen, until the page is left. */
function createMemory() {
  const kept = new Map();
  return {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, String(value)),
    removeItem: (key) => void kept.delete(key),
  };
}

const createScreen = () => ({
  path: '/',
  ratio: 1,
  local: createMemory(),
  session: createMemory(),
});

/** The quiz, its room and its six screens. Each screen (screen.js) finds itself in here. */
export const tryOut = {
  quiz: createTryQuiz(),
  room: createRoom(),
  isLoud: true,
  screens: {
    big: createScreen(),
    phone1: createScreen(),
    phone2: createScreen(),
    phone3: createScreen(),
    desk: createScreen(),
    remote: createScreen(),
  },
};
window.tryOut = tryOut;

const { quiz, room, screens } = tryOut;
const PASSWORD = 'try';

async function ask(path, body) {
  const response = await room.request(path, { method: 'POST', body: JSON.stringify(body) });
  return response.json();
}

async function until(look) {
  for (;;) {
    const found = await look();
    if (found) return found;
    await new Promise((resolve) => window.setTimeout(resolve, 60));
  }
}

/** Lays the quiz out for the desk, which starts it like a quiz master would. */
export async function setUpDesk() {
  quiz.passwordHash = (await ask('/__qnahut-password', { password: PASSWORD })).hash;
  screens.desk.session.setItem(`qnahut:host-auth:${quiz.id}`, 'true');
  screens.desk.path = `/quiz?quiz=${quiz.id}`;
}

/** Once the quiz is on: connects the big screen, signs the remote in and joins the teams. */
export async function letEverybodyIn() {
  const key = await until(() => screens.desk.local.getItem(`qnahut:screen-key:${quiz.id}`));
  screens.big.path = `/?view=projector&quiz=${quiz.id}&key=${key}`;

  const { remoteKey } = await ask('/__qnahut-login', { quizId: quiz.id, password: PASSWORD });
  screens.remote.local.setItem(`qnahut:remote-key:${quiz.id}`, remoteKey);
  screens.remote.path = `/remote?quiz=${quiz.id}`;

  for (const [i, { code }] of quiz.teams.entries()) {
    const session = await ask('/__qnahut-join', { quizId: quiz.id, identifier: code });
    const phone = screens[`phone${i + 1}`];
    phone.local.setItem('qnahut:team-session', JSON.stringify(session));
    phone.path = '/team?joined=1';
  }
}
