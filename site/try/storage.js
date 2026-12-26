/**
 * Takes the place of src/utils/storage.js and src/utils/library.js on the website. What a
 * visitor tries out is kept until they leave the page, and nothing stays in their browser.
 */
function table(entries) {
  const kept = new Map(entries);
  return {
    get: async (key) => kept.get(key),
    keys: async () => [...kept.keys()],
    all: async () => [...kept.values()],
    put: async (key, value) => void kept.set(key, value),
    remove: async (key) => void kept.delete(key),
  };
}

export const media = table();
export const recents = table();
export const saved = table();

// The desk finds the quiz that the page has laid out for it.
const given = window.parent.tryOut?.quiz;
const quizzes = table(given ? [[given.id, given]] : []);
let activeId = given?.id ?? null;

export const saveQuiz = (quiz) => quizzes.put(quiz.id, quiz);
export const loadQuiz = async (quizId) => (await quizzes.get(quizId)) ?? null;
export const removeQuiz = quizzes.remove;
export const allQuizzes = quizzes.all;
export const quizIds = quizzes.keys;
export const getActiveQuizId = () => activeId;
export const setActiveQuizId = (quizId) => {
  activeId = quizId;
};
