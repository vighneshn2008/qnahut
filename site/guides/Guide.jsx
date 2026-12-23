import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft } from 'lucide-react';
import logo from '../../public/logo.png';
import { DEFAULT_THEME } from '../../src/data/defaultTheme.js';
import { themeToCssVars } from '../../src/utils/theme.js';
import Downloads from '../Downloads.jsx';
import TryIt from './TryIt.jsx';

const PAGES = [
  ['questions', 'Question types'],
  ['themes', 'Themes'],
  ['hardware', 'Hardware'],
];

const codeBeside = (button) => button.parentElement.querySelector('code').textContent;

function copyCode(target) {
  const say = (text) => {
    target.textContent = text;
    window.setTimeout(() => {
      target.textContent = 'Copy';
    }, 1600);
  };
  navigator.clipboard.writeText(codeBeside(target)).then(
    () => say('Copied'),
    () => say('Not allowed'),
  );
}

/** The section being read, for the list beside the text. */
function useCurrentSection(sections) {
  const [current, setCurrent] = useState('');
  useEffect(() => {
    function find() {
      const passed = sections
        .flatMap(({ id, parts }) => [id, ...parts.map((part) => part.id)])
        .filter((id) => document.getElementById(id)?.getBoundingClientRect().top < 160);
      setCurrent(passed.at(-1) || '');
    }
    find();
    window.addEventListener('scroll', find, { passive: true });
    return () => window.removeEventListener('scroll', find);
  }, [sections]);
  return current;
}

function Contents({ sections, current, onFollow }) {
  const link = ({ id, text }) => (
    <a href={`#${id}`} aria-current={id === current ? 'location' : undefined} onClick={onFollow}>
      {text}
    </a>
  );
  return (
    <ul>
      {sections.map((section) => {
        const { id, parts } = section;
        const isOpen = id === current || parts.some((part) => part.id === current);
        return (
          <li key={id}>
            {link(section)}
            {parts.length > 0 && (isOpen || onFollow) && (
              <ul>
                {parts.map((part) => (
                  <li key={part.id}>{link(part)}</li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** One of the documents in docs/, as a page of the website. */
export default function Guide({ page, guide }) {
  const { sections } = guide;
  const current = useCurrentSection(sections);
  const [playing, setPlaying] = useState([]);
  const menuRef = useRef(null);

  function handleClick({ target }) {
    if (target.matches('[data-copy]')) copyCode(target);
    if (!target.matches('[data-try]')) return;
    const place = target.parentElement.nextElementSibling;
    const html = codeBeside(target);
    const isOpen = target.textContent === 'Close';
    target.textContent = isOpen ? 'Try it' : 'Close';
    setPlaying((now) =>
      isOpen ? now.filter((example) => example.place !== place) : [...now, { place, html }],
    );
  }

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
            <Contents sections={sections} current={current} />
          </nav>
        </aside>
        <main>
          <h1>{guide.title}</h1>
          <details className="guide-menu" ref={menuRef}>
            <summary>On this page</summary>
            <Contents
              sections={sections}
              current={current}
              onFollow={() => {
                menuRef.current.open = false;
              }}
            />
          </details>
          {/* Our own document, turned into HTML when the site was built. */}
          <div onClick={handleClick} dangerouslySetInnerHTML={{ __html: guide.html }} />
          {playing.map(({ place, html }) => createPortal(<TryIt html={html} />, place, html))}
          <div className="guide-end">
            <Downloads />
            <a className="btn btn-big" href="../#customize">
              <ArrowLeft size={20} aria-hidden="true" /> Back to the website
            </a>
          </div>
        </main>
      </div>
    </div>
  );
}
