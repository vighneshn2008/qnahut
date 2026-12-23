import { Download } from 'lucide-react';

const LATEST = 'https://github.com/vighneshn2008/qnahut/releases/latest';

const isMac = () => /Mac/.test(navigator.userAgent) && !/iPhone|iPad/.test(navigator.userAgent);

/** Both downloads, with the one for this computer first and in the main colour. */
export default function Downloads({ quiet = false }) {
  const systems = isMac() ? ['Mac', 'Windows'] : ['Windows', 'Mac'];
  return systems.map((system, index) => (
    <a
      key={system}
      className={`btn btn-big ${index === 0 && !quiet ? 'btn-primary' : ''}`}
      href={LATEST}
    >
      <Download size={20} aria-hidden="true" /> Download for {system}
    </a>
  ));
}
