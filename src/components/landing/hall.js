import { createCrowd } from '../stage/crowd.js';

/** What the quiz master sees: rows of people rising into the dark. Only there while it looks out. */
export function createHall(arena) {
  const rows = Array.from({ length: 4 * 25 }, (_, k) => {
    const row = Math.floor(k / 25);
    const i = k % 25;
    return {
      x: (i - 12 + (row % 2) * 0.5) * 1.16 + Math.sin(i * 7.3 + row) * 0.14,
      y: 0.5 + row * 0.34 + Math.sin(i * 3.7 + row * 2) * 0.08,
      z: 12.3 + row * 1.3 - (i - 12) ** 2 * 0.012,
      size: 1 + Math.sin(i * 5.1 + row * 4) * 0.06,
      phase: i * 2.4 + row * 1.7,
    };
  });
  const crowd = createCrowd(arena, rows);

  crowd.hall.visible = false;

  return {
    recolor: () => crowd.recolor(),
    /** `isSeen` while the camera looks into the hall. */
    update(clock, joy, isSeen) {
      crowd.hall.visible = isSeen;
      if (isSeen) crowd.move(clock, joy);
    },
  };
}
