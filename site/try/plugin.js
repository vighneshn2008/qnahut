import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = (path) => fileURLToPath(new URL(path, import.meta.url));
const FOR_SERVER = ['node:crypto', 'node:os', 'node:util', 'ws'];
const LOGOS = { 'favicon.svg': 'image/svg+xml', 'logo.png': 'image/png' };

/**
 * Lets the website run the app and its room server without a computer behind them: what
 * they need from Node.js and from the browser's storage comes from this folder instead.
 */
export function tryPlugin() {
  const read = (name) => readFileSync(file(`../../public/${name}`));
  return {
    name: 'qnahut-try',
    enforce: 'pre',
    resolveId(id, importer = '') {
      const from = importer.replaceAll('\\', '/');
      if (/\/server\/\w+\.js$/.test(from) && FOR_SERVER.includes(id)) return file('./node.js');
      if (/\/src\//.test(from) && /\/(storage|library)\.js$/.test(id)) return file('./storage.js');
      return null;
    },
    // The app asks for its logos next to the page.
    configureServer(server) {
      for (const [name, type] of Object.entries(LOGOS)) {
        server.middlewares.use(`/${name}`, (_request, response) => {
          response.setHeader('Content-Type', type);
          response.end(read(name));
        });
      }
    },
    generateBundle() {
      for (const fileName of Object.keys(LOGOS)) {
        this.emitFile({ type: 'asset', fileName, source: read(fileName) });
      }
    },
  };
}
