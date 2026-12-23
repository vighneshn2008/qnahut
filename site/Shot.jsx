import { useEffect, useState } from 'react';

const FILES = import.meta.glob('./pictures/*/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

const find = (themeName, name) =>
  FILES[`./pictures/${themeName.toLowerCase().replaceAll(' ', '-')}/${name}.webp`];

/**
 * A picture of the real app in the chosen theme. A new theme's picture loads
 * first, then fades in over the old one, so there is never an empty frame.
 */
export default function Shot({ name, themeName, alt, width = 1600, height = 900 }) {
  const wanted = find(themeName, name);
  const [shown, setShown] = useState({ src: wanted, before: null });

  useEffect(() => {
    if (wanted === shown.src) return undefined;
    let isCurrent = true;
    const image = new Image();
    image.src = wanted;
    image
      .decode()
      .catch(() => {})
      .then(() => isCurrent && setShown(({ src }) => ({ src: wanted, before: src })));
    return () => {
      isCurrent = false;
    };
  }, [wanted, shown.src]);

  return (
    <span className="shot">
      {shown.before && <img src={shown.before} alt="" width={width} height={height} />}
      <img
        key={shown.src}
        className={shown.before ? 'is-new' : ''}
        src={shown.src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
      />
    </span>
  );
}
