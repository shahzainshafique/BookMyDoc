import { addDays, dayKeyOf, isTime, minutesOf, startOfWeek, statusKind } from "./week";

const LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const visits = (appointments) =>
  appointments.filter((a) => statusKind(a.appointmentStatus) !== "cancelled");

export const visitsPerWeekday = (appointments) => {
  const counts = new Array(7).fill(0);
  for (const a of visits(appointments)) {
    const weekday = (new Date(a.appointmentDate).getUTCDay() + 6) % 7;
    counts[weekday] += 1;
  }
  return LABELS.map((label, i) => ({ label, count: counts[i] }));
};

// Visits in each of the `weeks` weeks up to and including today's week.
export const weeklyTrend = (appointments, todayKey, weeks = 8) => {
  const thisWeek = startOfWeek(todayKey);
  const starts = Array.from({ length: weeks }, (_, i) => addDays(thisWeek, (i - weeks + 1) * 7));
  const counts = Object.fromEntries(starts.map((s) => [s, 0]));
  for (const a of visits(appointments)) {
    const week = startOfWeek(dayKeyOf(a.appointmentDate));
    if (week in counts) counts[week] += 1;
  }
  return starts.map((weekStart) => ({ weekStart, count: counts[weekStart] }));
};

export const statusBreakdown = (appointments) => {
  const out = { booked: 0, seen: 0, cancelled: 0 };
  for (const a of appointments) out[statusKind(a.appointmentStatus)] += 1;
  return out;
};

// Visits by the hour they start in, in clock order, hours without visits left out.
export const busiestHours = (appointments) => {
  const counts = {};
  for (const a of visits(appointments).filter((v) => isTime(v.appointmentTime))) {
    const hour = Math.floor(minutesOf(a.appointmentTime) / 60);
    counts[hour] = (counts[hour] || 0) + 1;
  }
  return Object.keys(counts)
    .map(Number)
    .sort((a, b) => a - b)
    .map((hour) => ({ hour, count: counts[hour] }));
};
