/** 75 becomes "1:15". */
export function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** 1 becomes "1st", 12 "12th", 22 "22nd". */
export function ordinal(place) {
  const teens = place % 100 > 10 && place % 100 < 14;
  return `${place}${teens ? 'th' : ['th', 'st', 'nd', 'rd'][place % 10] || 'th'}`;
}
