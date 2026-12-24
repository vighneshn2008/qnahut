import { useEffect } from 'react';

/** Gives what the browser draws around the page the theme's colours: scrollbar and address bar. */
export function usePageColour({ colors }) {
  const { bgVoid, textMuted } = colors;
  useEffect(() => {
    const { style } = document.documentElement;
    style.background = bgVoid;
    style.scrollbarColor = `color-mix(in srgb, ${textMuted} 55%, ${bgVoid}) ${bgVoid}`;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bgVoid);
  }, [bgVoid, textMuted]);
}
