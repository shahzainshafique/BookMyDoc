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
