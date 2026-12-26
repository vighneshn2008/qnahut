/**
 * Where the six screens stand. `at` is a screen's place on the set, and `size` how big the
 * device itself is, both in pixels; the picture is scaled from one to the other.
 */
const PHONE = [390, 702];

export const SCREENS = {
  big: { title: 'Big screen', says: 'what the room sees on the projector', size: [1280, 720] },
  desk: { title: 'Your laptop', says: 'the desk you run the quiz from', size: [1360, 765] },
  phone1: { title: 'Night Owls', says: 'team phone', size: PHONE },
  phone2: { title: 'Monsoon Crew', says: 'team phone', size: PHONE },
  phone3: { title: 'Chai Break', says: 'team phone', size: PHONE },
  remote: { title: 'Your phone', says: 'the remote', size: PHONE },
};

export const LAYOUTS = {
  wide: {
    size: [1920, 1080],
    words: { x: 1290, y: 640, w: 540, h: 430 },
    at: {
      big: { x: 90, y: 112, w: 800, h: 450 },
      desk: { x: 90, y: 620, w: 800, h: 450 },
      phone1: { x: 960, y: 112, w: 250, h: 450 },
      phone2: { x: 1270, y: 112, w: 250, h: 450 },
      phone3: { x: 1580, y: 112, w: 250, h: 450 },
      remote: { x: 960, y: 620, w: 250, h: 450 },
    },
  },
  // On a phone the screens stand below each other, with the teams side by side.
  tall: {
    size: [1000, 3060],
    words: { x: 40, y: 180, w: 920, h: 330 },
    at: {
      big: { x: 20, y: 590, w: 960, h: 540 },
      phone1: { x: 20, y: 1220, w: 300, h: 540 },
      phone2: { x: 350, y: 1220, w: 300, h: 540 },
      phone3: { x: 680, y: 1220, w: 300, h: 540 },
      desk: { x: 20, y: 1850, w: 960, h: 540 },
      remote: { x: 20, y: 2480, w: 300, h: 540 },
    },
  },
};

/**
 * How to move the set so that `rect` fills the window: { x, y, scale }. With `isCover` it
 * reaches over the window's edges, like a camera flying into it.
 */
export function viewOf(rect, { width, height, top = 0, isCover = false }) {
  const scale = Math[isCover ? 'max' : 'min'](width / rect.w, height / rect.h);
  return {
    scale,
    x: (width - rect.w * scale) / 2 - rect.x * scale,
    y: top + (height - rect.h * scale) / 2 - rect.y * scale,
  };
}
