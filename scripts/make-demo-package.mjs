/**
 * Packs the demo quiz (scripts/demo) into public/demo.qnahutpkg.zip. That is
 * what "Try the demo" opens, and anyone can import the same file themselves.
 *
 *   npm run demo:package
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { packQuiz } from '../src/utils/quizPackage.js';
import { createIndiaQuiz, INDIA_THEME } from './demo/indiaQuiz.mjs';

const output = fileURLToPath(new URL('../public/demo.qnahutpkg.zip', import.meta.url));
const zip = packQuiz(createIndiaQuiz(), INDIA_THEME);
const file = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
writeFileSync(output, file);
console.log(`Wrote ${output} (${Math.round(file.length / 1024)} KB)`);
