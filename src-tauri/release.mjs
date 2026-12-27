/**
 * Describes the files of a release for the apps that look for updates:
 *
 *   node release.mjs <folder with the files> <version>
 *
 * latest.json is for this app. latest.yml and latest-mac.yml are for the Electron versions, up
 * to 2.2.6, which move over to this one through them.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function describeForElectron(file, version) {
  const bytes = fs.readFileSync(file);
  const sha512 = createHash('sha512').update(bytes).digest('base64');
  const name = path.basename(file);
  return `version: ${version}
files:
  - url: ${name}
    sha512: ${sha512}
    size: ${bytes.length}
path: ${name}
sha512: ${sha512}
releaseDate: '${new Date().toISOString()}'
`;
}

if (process.argv[1] === import.meta.filename) {
  const [folder, version] = process.argv.slice(2);
  const at = (name) => path.join(folder, name);
  const windows = `QNAHUT-setup-${version}.exe`;
  const mac = `QNAHUT-${version}-mac.app.tar.gz`;
  const place = (name) => ({
    signature: fs.readFileSync(at(`${name}.sig`), 'utf8'),
    url: `https://github.com/vighneshn2008/qnahut/releases/download/v${version}/${name}`,
  });
  const latest = {
    version,
    pub_date: new Date().toISOString(),
    platforms: {
      'windows-x86_64': place(windows),
      'darwin-x86_64': place(mac),
      'darwin-aarch64': place(mac),
    },
  };
  fs.writeFileSync(at('latest.json'), JSON.stringify(latest, null, 2));
  fs.writeFileSync(at('latest.yml'), describeForElectron(at(windows), version));
  fs.writeFileSync(
    at('latest-mac.yml'),
    describeForElectron(at(`QNAHUT-${version}-mac.dmg`), version),
  );
}
