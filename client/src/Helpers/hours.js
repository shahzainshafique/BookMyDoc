// Working hours: [{ dayOfWeek, startTime, endTime }], one entry per open day.

export const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const HALF_HOURS = Array.from({ length: 48 }, (_, i) =>
  `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`
);

export const DEFAULT_HOURS = WEEK.slice(0, 5).map((dayOfWeek) => ({
  dayOfWeek,
  startTime: "09:00",
  endTime: "17:00",
}));

// Doctors who never set hours are bookable Mon-Fri 09:00-17:00 (server rule).
export const hoursOrDefault = (slots) => (slots && slots.length ? slots : DEFAULT_HOURS);

export const hoursProblem = (slots) => {
  const bad = slots.find((s) => s.startTime >= s.endTime);
  if (bad) return `${bad.dayOfWeek} must end after it starts.`;
  if (!slots.length) return "Pick at least one working day.";
  return null;
};

// "Mon 09:00–17:00, Thu 14:00–18:30"
export const formatHours = (slots) =>
  WEEK.map((day) => slots.find((s) => s.dayOfWeek === day))
    .filter(Boolean)
    .map((s) => `${s.dayOfWeek.slice(0, 3)} ${s.startTime}–${s.endTime}`)
    .join(", ");

// "Mon to Fri, 09:00 to 17:00. Sat, 10:00 to 14:00", or "Every day, ..."
// when the whole week shares the same hours.
export const compactHours = (slots) => {
  const byDay = WEEK.map((day) => slots.find((s) => s.dayOfWeek === day) || null);
  const runs = [];
  byDay.forEach((slot, i) => {
    const last = runs[runs.length - 1];
    if (
      slot &&
      last &&
      last.end === i - 1 &&
      last.startTime === slot.startTime &&
      last.endTime === slot.endTime
    ) {
      last.end = i;
    } else if (slot) {
      runs.push({ start: i, end: i, startTime: slot.startTime, endTime: slot.endTime });
    }
  });
  if (runs.length === 1 && runs[0].start === 0 && runs[0].end === 6) {
    return `Every day, ${runs[0].startTime} to ${runs[0].endTime}`;
  }
  return runs
    .map((r) => {
      const days =
        r.start === r.end
          ? WEEK[r.start].slice(0, 3)
          : `${WEEK[r.start].slice(0, 3)} to ${WEEK[r.end].slice(0, 3)}`;
      return `${days}, ${r.startTime} to ${r.endTime}`;
    })
    .join(". ");
};
