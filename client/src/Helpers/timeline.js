// Helpers for the health timeline: a patient's visits and lab reports in one list.
import { localDayKey } from "./dates";
import { visitDayKey } from "./visits";

const pad = (n) => String(n).padStart(2, "0");

// The calendar day an event belongs to: a visit's booked day, or the local
// day a report was added.
export const eventDayKey = (event) =>
  event.type === "visit" ? visitDayKey(event.date) || "" : localDayKey(new Date(event.date));

const eventTime = (event) => {
  if (event.type === "visit") return event.time || "00:00";
  const d = new Date(event.date);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const sortKey = (event) => `${eventDayKey(event)} ${eventTime(event)}`;
const isOpen = (status) => status !== "cancelled" && status !== "completed";

// Upcoming: open visits later today or after, soonest first.
// History: everything else, newest first.
export const splitTimeline = (events, todayKey, nowHHMM) => {
  const isUpcoming = (e) => {
    if (e.type !== "visit" || !isOpen(e.status)) return false;
    const day = eventDayKey(e);
    return day > todayKey || (day === todayKey && eventTime(e) >= nowHHMM);
  };
  return {
    upcoming: events.filter(isUpcoming).sort((a, b) => sortKey(a).localeCompare(sortKey(b))),
    history: events.filter((e) => !isUpcoming(e)).sort((a, b) => sortKey(b).localeCompare(sortKey(a))),
  };
};

// Consecutive events grouped by month, with a label like "December 2026".
export const groupByMonth = (events, locale) => {
  const groups = [];
  for (const event of events) {
    const key = eventDayKey(event).slice(0, 7);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      const label = new Date(`${key}-01T00:00:00Z`).toLocaleDateString(locale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      });
      group = { key, label, events: [] };
      groups.push(group);
    }
    group.events.push(event);
  }
  return groups;
};

export const onlyType = (events, type) => (type === "all" ? events : events.filter((e) => e.type === type));

export const recordCounts = (events) => ({
  visits: events.filter((e) => e.type === "visit" && e.status === "completed").length,
  reports: events.filter((e) => e.type === "report").length,
  outOfRange: events.reduce((n, e) => n + (e.type === "report" ? e.outOfRange || 0 : 0), 0),
});
