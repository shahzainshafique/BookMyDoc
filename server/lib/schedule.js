// Working hours and bookable slots. Pure functions: no database access.

const SLOT_MINUTES = 30;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Accounts from before working hours existed have none; they get these.
const DEFAULT_HOURS = DAYS.slice(1, 6).map((dayOfWeek) => ({
  dayOfWeek,
  startTime: "09:00",
  endTime: "17:00",
}));

const MESSAGES = {
  invalid: "Invalid date or time",
  hours: "Pick a time within the doctor's working hours",
  past: "That date has already passed",
  taken: "That time is already booked",
};

const TIME_RE = /^([01]\d|2[0-3]):(00|30)$/;
const toMinutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// "YYYY-MM-DD" -> Date at UTC midnight, or null if it isn't a real date.
const parseDayKey = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
};

const dayKeyOf = (date) => new Date(date).toISOString().slice(0, 10);

// Checks a week of hours: one range per day, on the half hour, start < end.
const validateHours = (input) => {
  if (!Array.isArray(input)) return { error: "Working hours must be a list of days" };
  // An empty list would read as "never set" and open the default weekdays.
  if (input.length === 0) return { error: "Pick at least one working day" };
  const seen = new Set();
  const slots = [];
  for (const entry of input) {
    const { dayOfWeek, startTime, endTime } = entry || {};
    if (!DAYS.includes(dayOfWeek)) return { error: `Unknown day: ${dayOfWeek}` };
    if (seen.has(dayOfWeek)) return { error: `${dayOfWeek} is listed twice` };
    if (!TIME_RE.test(startTime || "") || !TIME_RE.test(endTime || "")) {
      return { error: `Times for ${dayOfWeek} must be on the hour or half hour (HH:MM)` };
    }
    if (toMinutes(startTime) >= toMinutes(endTime)) {
      return { error: `${dayOfWeek} must end after it starts` };
    }
    seen.add(dayOfWeek);
    slots.push({ dayOfWeek, startTime, endTime });
  }
  return { slots };
};

const hoursFor = (doctor) => {
  const slots = (doctor && doctor.availableSlots) || [];
  return slots.length ? slots : DEFAULT_HOURS;
};

const takenTimes = (doctor, dayKey, ignoreAppointmentId) =>
  new Set(
    ((doctor && doctor.appointments) || [])
      .filter(
        (a) =>
          a.appointmentStatus !== "cancelled" &&
          a.appointmentId !== ignoreAppointmentId &&
          a.appointmentDate &&
          dayKeyOf(a.appointmentDate) === dayKey
      )
      .map((a) => a.appointmentTime)
  );

// Every slot of the doctor's working range that day, marked free or taken.
const daySlots = (doctor, dayKey, { ignoreAppointmentId } = {}) => {
  const date = parseDayKey(dayKey);
  if (!date) return [];
  const range = hoursFor(doctor).find((s) => s.dayOfWeek === DAYS[date.getUTCDay()]);
  if (!range) return [];
  const taken = takenTimes(doctor, dayKey, ignoreAppointmentId);
  const slots = [];
  for (let m = toMinutes(range.startTime); m + SLOT_MINUTES <= toMinutes(range.endTime); m += SLOT_MINUTES) {
    const time = toTime(m);
    slots.push({ time, available: !taken.has(time) });
  }
  return slots;
};

// null when the slot can be booked, otherwise the reason it can't.
const checkBookable = (doctor, dayKey, time, { now = new Date(), ignoreAppointmentId } = {}) => {
  const date = parseDayKey(dayKey);
  if (!date || typeof time !== "string" || !TIME_RE.test(time)) return MESSAGES.invalid;
  // Visitors' calendar days run up to a day behind UTC (west of Greenwich),
  // so "today" for them can be the server's yesterday.
  if (dayKey < dayKeyOf(new Date(new Date(now).getTime() - 86400000))) return MESSAGES.past;
  const slot = daySlots(doctor, dayKey, { ignoreAppointmentId }).find((s) => s.time === time);
  if (!slot) return MESSAGES.hours;
  if (!slot.available) return MESSAGES.taken;
  return null;
};

module.exports = {
  SLOT_MINUTES,
  DAYS,
  DEFAULT_HOURS,
  MESSAGES,
  parseDayKey,
  validateHours,
  hoursFor,
  daySlots,
  checkBookable,
};
