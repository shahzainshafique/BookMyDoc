const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// "Today", "Yesterday", "Monday, 21 December", or with the year when it isn't this year.
export const dayLabel = (date, now = new Date()) => {
  const d = new Date(date);
  if (sameDay(d, now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return "Yesterday";
  const weekday = d.toLocaleDateString("en-GB", { weekday: "long" });
  const dayMonth = d.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  return `${weekday}, ${dayMonth}${d.getFullYear() === now.getFullYear() ? "" : ` ${d.getFullYear()}`}`;
};

export const timeOf = (iso) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

// Messages (oldest first) in runs of one local day each.
export const groupByDay = (messages, now = new Date()) => {
  const groups = [];
  for (const m of messages) {
    const d = new Date(m.createdAt);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.messages.push(m);
    else groups.push({ key, label: dayLabel(d, now), messages: [m] });
  }
  return groups;
};

// The id of my latest message the other side has read, for a "Read" mark.
export const lastReadMine = (messages, myRole) => {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m.from === myRole && m.readAt) return m._id;
  }
  return null;
};

// Adds or updates messages by id, keeping them oldest first.
export const mergeMessages = (current, incoming) => {
  const byId = new Map(current.map((m) => [m._id, m]));
  for (const m of incoming) byId.set(m._id, { ...byId.get(m._id), ...m });
  return [...byId.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
};
