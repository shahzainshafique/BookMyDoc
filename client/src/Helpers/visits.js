// Helpers for the patient's own visits.

// "YYYY-MM-DD" for a stored date (UTC midnight of the booked day), or null
// when the date is missing or broken.
export const visitDayKey = (storedDate) => {
  if (!storedDate) return null;
  const date = new Date(storedDate);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

const isOpen = (status) => status !== "cancelled" && status !== "completed";
const sortKey = (visit) => `${visitDayKey(visit.appointmentDate) || ""} ${visit.appointmentTime || ""}`;

// Upcoming: open visits later today or on a later day, soonest first.
// Past: everything else (finished, cancelled, already gone, undated), newest first.
export const splitVisits = (visits, todayKey, nowHHMM) => {
  const isUpcoming = (v) => {
    const day = visitDayKey(v.appointmentDate);
    if (!day || !isOpen(v.appointmentStatus)) return false;
    if (day > todayKey) return true;
    return day === todayKey && String(v.appointmentTime || "") >= nowHHMM;
  };
  const upcoming = visits.filter(isUpcoming).sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  const past = visits.filter((v) => !isUpcoming(v)).sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
  return { upcoming, past };
};

export const greeting = (hour) => {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
};

export const specialtiesOf = (doctors) =>
  [...new Set(doctors.map((d) => d.specialization).filter(Boolean))];

// Whether the video visit for an appointment can be joined: it is still
// open and booked for today (the whole day, so a late start still works).
export const canJoinToday = (appt, todayKey) =>
  isOpen(appt?.appointmentStatus) && Boolean(appt?.appointmentStatus) && visitDayKey(appt?.appointmentDate) === todayKey;
