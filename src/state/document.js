/** Decides whether a quiz has changes worth saving. Pure, so it can be tested. */

/** A short fingerprint of a text (cyrb53). */
function fingerprint(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/**
 * Stands for everything a saved file holds. Moving through the questions,
 * the timer and who is online don't count as changes; scores do.
 */
export function contentMark(quiz) {
  return fingerprint(
    JSON.stringify([
      quiz.name,
      quiz.description,
      quiz.logoDataUrl,
      quiz.modes,
      quiz.questions,
      quiz.theme,
      quiz.teams.map(({ connected: _connected, ...team }) => team),
    ]),
  );
}

/** What the home page shows of a quiz without loading it. */
export function coverOf(quiz) {
  return {
    logo: quiz.logoDataUrl || null,
    colors: quiz.theme?.colors || null,
    font: quiz.theme?.fonts?.display || null,
    teams: quiz.teams.length,
    questions: quiz.questions.filter((item) => !item.isSlide).length,
  };
}
