const STEPS = 11;

/**
 * Shakes a whole page for a moment, words and all. A `power` of 1 is a good bang.
 * `grow` makes it a little bigger meanwhile, to hide the edges of a full screen, and
 * `tilt` is how many degrees it turns.
 */
export function shakePage(page, power = 1, { grow = 0, tilt = 0.5 } = {}) {
  const frames = Array.from({ length: STEPS }, (_, i) => {
    const left = power * (1 - i / (STEPS - 1)) ** 1.4;
    const side = i % 2 ? 1 : -1;
    const x = side * 1.5 * left;
    const y = ((i % 3) - 1) * 1.2 * left;
    const turn = side * -tilt * left;
    return {
      transform: `translate(${x}vmin, ${y}vmin) rotate(${turn}deg) scale(${1 + grow * left})`,
    };
  });
  page?.animate(frames, { duration: 360 + power * 90, easing: 'ease-out' });
}
