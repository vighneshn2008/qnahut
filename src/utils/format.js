/** 75 becomes "1:15". */
export function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** 1 becomes "1st", 12 "12th", 22 "22nd". */
export function ordinal(place) {
  const teens = place % 100 > 10 && place % 100 < 14;
  return `${place}${teens ? 'th' : ['th', 'st', 'nd', 'rd'][place % 10] || 'th'}`;
}

const UNITS = [
  ['minute', 60_000],
  ['hour', 60 * 60_000],
  ['day', 24 * 60 * 60_000],
];

/** "5 minutes ago", or the date once it is more than a week back. */
export function timeAgo(time, now = Date.now()) {
  const past = Math.max(0, now - time);
  if (past < UNITS[0][1]) return 'Just now';
  if (past > 7 * UNITS[2][1])
    return new Date(time).toLocaleDateString('en', { dateStyle: 'medium' });
  const [unit, length] = UNITS.findLast(([, size]) => past >= size);
  const count = Math.floor(past / length);
  return `${count} ${unit}${count === 1 ? '' : 's'} ago`;
}
