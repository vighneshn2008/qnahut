import { Marked } from 'marked';

const REPO = 'https://github.com/vighneshn2008/qnahut/blob/main/docs/';
/** The guides that have a page here. Links to any other document go to GitHub. */
export const GUIDES = {
  'question-types.md': 'questions.html',
  'themes.md': 'themes.html',
  'physical-buzzers.md': 'hardware.html',
};

/** The same names GitHub gives headings, so links work in both places. */
export const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');

export function guideLink(href) {
  if (/^(https?:|#)/.test(href)) return href;
  const [file, hash] = href.split('#');
  return `${GUIDES[file] || REPO + file}${hash ? `#${hash}` : ''}`;
}

/** A guide from docs/ as a page: its title, its sections and its HTML. */
export function renderGuide(source) {
  const sections = [];
  const [, title] = /^# (.+)$/m.exec(source);
  // The page lists its sections beside the text, so the list in the document goes.
  const body = source.replace(/^# .+$/m, '').replace(/^(- \[[^\]]+\]\(#[^)]+\)\n)+/m, '');
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth, text }) {
        const id = slug(text);
        if (depth === 2) sections.push({ id, text, parts: [] });
        if (depth === 3) sections.at(-1)?.parts.push({ id, text });
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>`;
      },
      link({ href, tokens }) {
        return `<a href="${guideLink(href)}">${this.parser.parseInline(tokens)}</a>`;
      },
      table(token) {
        const cells = (row, tag) =>
          `<tr>${row.map((cell) => `<${tag}>${this.parser.parseInline(cell.tokens)}</${tag}>`).join('')}</tr>`;
        const rows = token.rows.map((row) => cells(row, 'td')).join('');
        return `<div class="guide-table" tabindex="0"><table><thead>${cells(token.header, 'th')}</thead><tbody>${rows}</tbody></table></div>`;
      },
      code({ text, lang }) {
        const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
        // ```html try: the page plays this one, in the space after it.
        const canTry = /\btry\b/.test(lang || '');
        const tryButton = canTry ? '<button type="button" data-try>Try it</button>' : '';
        const place = canTry ? '<div class="guide-try"></div>' : '';
        return `<div class="guide-code">${tryButton}<button type="button" data-copy>Copy</button><pre tabindex="0"><code>${safe}</code></pre></div>${place}`;
      },
    },
  });
  return { html: marked.parse(body), title, sections };
}

/** Lets a page import a guide. The work is done while the site is built. */
export function guidePlugin() {
  return {
    name: 'qnahut-guides',
    transform(source, id) {
      if (!id.endsWith('.md')) return null;
      return { code: `export default ${JSON.stringify(renderGuide(source))};`, map: null };
    },
  };
}
