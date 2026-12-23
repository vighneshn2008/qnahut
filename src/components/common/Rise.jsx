import { useEffect, useRef, useState } from 'react';

/** True once the element is in view, `inset` above the bottom of the window. */
function useSeen(ref, inset = '12%') {
  const [isSeen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { rootMargin: `0px 0px -${inset} 0px` },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [inset, ref]);
  return isSeen;
}

/** A heading whose words come up one after the other, like titles on a TV show. */
export function RisingTitle({ as: Tag = 'h2', inset, children, ...rest }) {
  const ref = useRef(null);
  const isSeen = useSeen(ref, inset);
  return (
    <Tag ref={ref} className={`rising ${isSeen ? 'is-seen' : ''}`} {...rest}>
      {children.split(' ').map((word, index) => (
        <span key={`${word}${index}`}>
          {index > 0 && ' '}
          <span className="rising-word">
            <span style={{ '--turn': index }}>{word}</span>
          </span>
        </span>
      ))}
    </Tag>
  );
}

/** Anything else that comes in softly. `turn` makes a row arrive in order. */
export function Rise({ as: Tag = 'p', turn = 0, inset, className = '', style, children, ...rest }) {
  const ref = useRef(null);
  const isSeen = useSeen(ref, inset);
  return (
    <Tag
      ref={ref}
      className={`rise ${isSeen ? 'is-seen' : ''} ${className}`}
      style={{ ...style, '--turn': turn }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
