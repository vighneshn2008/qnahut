/** What each part of a line of HTML, JavaScript or JSON is, for its colour. */
const TOKENS = new RegExp(
  [
    '(?<note><!--[\\s\\S]*?-->|(?<!:)//[^\\n]*)',
    '(?<text>`[^`]*`|\'[^\'\\n]*\'|"[^"\\n]*")',
    '(?<tag></?[a-z][\\w-]*|/?>)',
    '(?<word>\\b(?:const|let|function|return|if|else|new|true|false|null)\\b|=>)',
    '(?<name>\\bdata-[\\w-]+|\\b[a-z]+(?==["\'])|\\b[a-zA-Z_]\\w*(?=\\())',
    '(?<number>\\b\\d+(?:\\.\\d+)?\\b)',
  ].join('|'),
  'g',
);

/** Code as coloured pieces. */
export function highlight(code) {
  const pieces = [];
  let from = 0;
  for (const match of code.matchAll(TOKENS)) {
    if (match.index > from) pieces.push(code.slice(from, match.index));
    const [kind] = Object.entries(match.groups).find(([, found]) => found !== undefined);
    pieces.push(
      <span key={match.index} className={`t-${kind}`}>
        {match[0]}
      </span>,
    );
    from = match.index + match[0].length;
  }
  pieces.push(code.slice(from));
  return pieces;
}
