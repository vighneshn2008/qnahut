/** Puts together what the trial packs: the built pages, the server and a Node.js to run it. */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const stage = path.join(here, 'stage');
fs.rmSync(stage, { recursive: true, force: true });
fs.cpSync(path.join(here, '..', 'dist'), path.join(stage, 'dist'), { recursive: true });
await build({
  entryPoints: { server: path.join(here, 'server.js'), old: path.join(here, 'old', 'main.js') },
  outdir: stage,
  outExtension: { '.js': '.cjs' },
  bundle: true,
  minify: true,
  platform: 'node',
  target: 'node22',
  // Two optional speed-ups of ws, which it does without.
  external: ['bufferutil', 'utf-8-validate'],
});

// On a Mac, the workflow puts both kinds of Node.js there itself.
if (process.platform === 'win32') {
  fs.mkdirSync(path.join(here, 'binaries'), { recursive: true });
  fs.copyFileSync(
    process.execPath,
    path.join(here, 'binaries', 'qnahut-server-x86_64-pc-windows-msvc.exe'),
  );
}
