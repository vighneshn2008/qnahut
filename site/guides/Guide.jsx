import { useEffect } from 'react';
import { ArrowLeft, Download } from 'lucide-react';
import logo from '../../public/logo.png';
import { DEFAULT_THEME } from '../../src/data/defaultTheme.js';
import { themeToCssVars } from '../../src/utils/theme.js';

const DOWNLOAD = 'https://github.com/vighneshn2008/qnahut/releases/latest';
const PAGES = [
  ['questions', 'Question types'],
  ['themes', 'Themes'],
  ['hardware', 'Hardware'],
];

function copyCode({ target }) {
  if (!target.matches('[data-copy]')) return;
  const say = (text) => {
    target.textContent = text;
    window.setTimeout(() => {
      target.textContent = 'Copy';
    }, 1600);
  };
  navigator.clipboard.writeText(target.nextElementSibling.textContent).then(
    () => say('Copied'),
    () => say('Not allowed'),
  );
}

/** One of the documents in docs/, as a page of the website. */
export default function Guide({ page, guide }) {
  // The browser looked for the section in the link before the page was drawn.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
  }, []);

  return (
    <div className="app-root site guide" id="top" style={themeToCssVars(DEFAULT_THEME)}>
      <header className="site-bar is-solid">
        <a className="topbar-brand" href="../">
          <img src={logo} alt="" />
          <span>QNAHUT</span>
        </a>
        <nav aria-label="Guides">
          {PAGES.map(([name, label]) => (
            <a key={name} href={`${name}.html`} aria-current={name === page ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>
      </header>
      <div className="guide-page">
        <aside>
          <nav aria-label="On this page">
            {guide.sections.map(({ id, text }) => (
              <a key={id} href={`#${id}`}>
                {text}
              </a>
            ))}
          </nav>
        </aside>
        <main>
          <h1>{guide.title}</h1>
          {/* Our own document, turned into HTML when the site was built. */}
          <div onClick={copyCode} dangerouslySetInnerHTML={{ __html: guide.html }} />
          <div className="guide-end">
            <a className="btn btn-big btn-primary" href={DOWNLOAD}>
              <Download size={20} aria-hidden="true" /> Download for Windows
            </a>
            <a className="btn btn-big" href="../#customize">
              <ArrowLeft size={20} aria-hidden="true" /> Back to the website
            </a>
          </div>
        </main>
      </div>
    </div>
  );
}
