/**
 * Build settings for updates: node sign.mjs <version> > settings.json
 *
 * The app only takes updates signed with the key it was built for. The trial has a new key for
 * every build, made by `tauri signer generate`, which is thrown away afterwards. A real release
 * needs one that is kept, and kept secret.
 */
import fs from 'node:fs';

const [version] = process.argv.slice(2);
const settings = {
  version,
  bundle: { createUpdaterArtifacts: true },
  plugins: {
    updater: {
      pubkey: fs.readFileSync('update.key.pub', 'utf8').trim(),
      // For check.mjs, which hands out the update itself. The signature still has to be right.
      dangerousInsecureTransportProtocol: true,
    },
  },
};
console.log(JSON.stringify(settings));
