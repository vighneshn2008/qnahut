import { Fragment } from 'react';

// Scripts such as Hindi or Arabic join their letters, so there only whole words move.
const LOOSE_LETTERS = /^[\p{Script=Latin}\p{N}\p{P}\p{Sc}\p{Sm}\s]+$/u;
// Letters of a word longer than this have to break onto a second line.
const LONGEST = 18;

/**
 * Words as thick as blocks that slam in letter by letter. `--letters` says how long
 * the longest word is and `--length` how long all of them are, so that the page can
 * choose a size that they fit in.
 */
export default function BigWords({ text = '', as: Tag = 'strong', className = '' }) {
  const words = text.trim().split(/\s+/);
  const longest = Math.max(1, ...words.map((word) => word.length));
  const isLoose = LOOSE_LETTERS.test(text) && longest <= LONGEST;
  const parts = words.map((word) => (isLoose ? [...word] : [word]));
  const count = parts.flat().length;
  let order = -1;

  return (
    <Tag
      className={`big-words ${className}`}
      style={{
        '--letters': Math.min(longest, LONGEST),
        '--length': Math.max(1, text.length),
        '--step': `${Math.min(45, 420 / count)}ms`,
      }}
    >
      <span className="only-aloud">{text}</span>
      <span aria-hidden="true">
        {parts.map((letters, i) => (
          <Fragment key={i}>
            {i > 0 && ' '}
            <span className={isLoose ? 'big-word' : undefined}>
              {letters.map((letter, j) => {
                order += 1;
                return (
                  <i key={j} style={{ '--i': order }}>
                    {letter}
                  </i>
                );
              })}
            </span>
          </Fragment>
        ))}
      </span>
    </Tag>
  );
}
