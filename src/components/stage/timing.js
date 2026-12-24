/** What the set and the words on the page have to do at the same moment, in seconds. */

// The name of a new round lands on the board.
export const ROUND_LANDS = 1.1;

/** The pillar of the team in this place starts to grow. The best one is the last. */
export const pillarStarts = (place, count) =>
  0.45 + (count - 1 - place) * Math.min(0.2, 1.4 / count);

// From then until it is as high as it gets.
export const PILLAR_GROWS = 0.7;
