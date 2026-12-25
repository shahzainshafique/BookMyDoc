// Calendar arithmetic on "YYYY-MM-DD" day keys. Day keys are handled as UTC
// dates so that adding days never trips over daylight-saving changes.

const toDate = (dayKey) => new Date(`${dayKey}T00:00:00Z`);
const toKey = (date) => date.toISOString().split("T")[0];

export const addDays = (dayKey, days) => {
  const date = toDate(dayKey);
  date.setUTCDate(date.getUTCDate() + days);
  return toKey(date);
};

// The Monday of the week holding dayKey.
export const startOfWeek = (dayKey) => {
  const weekday = (toDate(dayKey).getUTCDay() + 6) % 7; // Monday = 0
  return addDays(dayKey, -weekday);
};

export const weekDays = (mondayKey) =>
  Array.from({ length: 7 }, (_, i) => addDays(mondayKey, i));

// Stored dates are UTC midnight of the booked day.
export const dayKeyOf = (storedDate) => new Date(storedDate).toISOString().split("T")[0];

export const isTime = (time) => typeof time === "string" && /^\d{2}:\d{2}$/.test(time);

export const minutesOf = (time) => {
  const [h, m] = String(time).split(":").map(Number);
  return h * 60 + m;
};

export const statusKind = (status) => {
  if (status === "completed") return "seen";
  if (status === "cancelled") return "cancelled";
  return "booked";
};

// [firstHour, lastHour] for the calendar: working hours widened to whole
// hours, and widened again for any appointment that falls outside them.
export const hourRange = (slots, allTimes = []) => {
  const times = allTimes.filter(isTime);
  const starts = [...(slots || []).map((s) => s.startTime), ...times];
  const ends = [...(slots || []).map((s) => s.endTime), ...times.map((t) => minutesOf(t) + 30)];
  if (!starts.length) return [9, 17];
  const first = Math.min(...starts.map(minutesOf));
  const last = Math.max(...ends.map((e) => (typeof e === "number" ? e : minutesOf(e))));
  return [Math.floor(first / 60), Math.ceil(last / 60)];
};

// The first booked visit at or after `nowMinutes`, from one day's list.
export const nextUp = (appointments, nowMinutes) =>
  [...appointments]
    .filter((a) => statusKind(a.appointmentStatus) === "booked" && isTime(a.appointmentTime))
    .sort((a, b) => minutesOf(a.appointmentTime) - minutesOf(b.appointmentTime))
    .find((a) => minutesOf(a.appointmentTime) >= nowMinutes) || null;
