import { Download } from 'lucide-react';

const LATEST = 'https://github.com/vighneshn2008/qnahut/releases/latest';

const isMac = () => /Mac/.test(navigator.userAgent) && !/iPhone|iPad/.test(navigator.userAgent);

/** Both downloads, equally big, with the one for this computer first. */
export default function Downloads({ quiet = false }) {
  const systems = isMac() ? ['Mac', 'Windows'] : ['Windows', 'Mac'];
  return systems.map((system) => (
    <a
      key={system}
      className={`btn btn-big site-download ${quiet ? '' : 'btn-primary'}`}
      href={LATEST}
      aria-label={`Download for ${system}`}
    >
      <Download size={20} aria-hidden="true" />
      <span>
        <span className="site-wide">Download for</span> {system}
      </span>
    </a>
  ));
}
