// Today's date as "YYYY-MM-DD" in the user's own time zone.
// (toISOString() would give the UTC date, which is a day off for part of
// the day in most time zones.)
export const localDayKey = (date = new Date()) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
