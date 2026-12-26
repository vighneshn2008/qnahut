import { bare } from '../../hooks/useJoinCode.js';

/** What to type to get here: the name, and the number for phones that don't know names. */
export default function Address({ origin, name, path }) {
  const number = <strong>{`${bare(origin)}${path}`}</strong>;
  if (!name) return number;
  return (
    <>
      <strong>{`${name}${path}`}</strong> or {number}
    </>
  );
}
