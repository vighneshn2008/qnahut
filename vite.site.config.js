import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { GUIDES, guidePlugin } from './site/markdown.js';
import { tryPlugin } from './site/try/plugin.js';

const page = (file) => fileURLToPath(new URL(`./site/${file}`, import.meta.url));

/** The website on GitHub Pages: the app's story, a way to try it and to join, and the guides in docs/. */
export default defineConfig({
  root: fileURLToPath(new URL('./site', import.meta.url)),
  // Relative, because GitHub Pages serves it from /qnahut/.
  base: './',
  plugins: [guidePlugin(), tryPlugin(), react()],
  server: { port: 5190, strictPort: true, fs: { allow: ['..'] } },
  build: {
    outDir: fileURLToPath(new URL('./site-dist', import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      input: [
        'index.html',
        'join.html',
        'try.html',
        // One of the screens on that page, in a frame of its own.
        'screen.html',
        ...Object.values(GUIDES).map((name) => `guides/${name}`),
      ].map(page),
    },
  },
});
