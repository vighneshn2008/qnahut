/**
 * Build settings: node sign.mjs <version> > settings.json
 *
 * The app only takes updates that were signed with the key belonging to `pubkey` in
 * tauri.conf.json. That key is a secret of the repository. Without it no installed QNAHUT can
 * be updated any more, so it has to be kept.
 */
const [version] = process.argv.slice(2);
const settings = {
  version,
  bundle: { createUpdaterArtifacts: true },
  // For check.mjs, which hands out an update itself. The signature still has to be right.
  plugins: { updater: { dangerousInsecureTransportProtocol: true } },
};
console.log(JSON.stringify(settings));
