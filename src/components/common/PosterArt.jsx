/** How a cover lights its poster. Without one, the colours of the app do it. */
function lights({ colors, font } = {}) {
  if (!colors) return undefined;
  return {
    '--poster-back': colors.bgVoid,
    '--poster-mid': colors.bgRaised,
    '--poster-light': colors.accentPrimary,
    '--poster-text': colors.textPrimary,
    '--poster-font': font,
  };
}

/** A quiz as a show poster: its name under three stage lights, in its own colours. */
export default function PosterArt({ name, cover, children }) {
  return (
    <span className="poster-art" style={lights(cover || undefined)} aria-hidden="true">
      <i />
      <i />
      <i />
      {cover?.logo && <img src={cover.logo} alt="" />}
      {children}
      <span className={name.length > 22 ? 'is-long' : ''}>{name}</span>
    </span>
  );
}
