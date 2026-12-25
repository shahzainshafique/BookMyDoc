export const patientName = (appointment) =>
  [appointment?.patient?.firstname, appointment?.patient?.lastname].filter(Boolean).join(" ") ||
  "Unknown patient";

// "Friday, 25 December" for a day key, read as that calendar day.
export const longDay = (dayKey) =>
  new Date(`${dayKey}T00:00:00Z`).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

// "21 to 27 Dec" or "28 Dec to 3 Jan"
export const weekLabel = (fromKey, toKey) => {
  const fmt = (key, withMonth) =>
    new Date(`${key}T00:00:00Z`).toLocaleDateString(undefined, {
      day: "numeric",
      ...(withMonth ? { month: "short" } : {}),
      timeZone: "UTC",
    });
  const sameMonth = fromKey.slice(0, 7) === toKey.slice(0, 7);
  return `${fmt(fromKey, !sameMonth)} to ${fmt(toKey, true)}`;
};

export const STATUS_LABEL = { booked: "Booked", seen: "Seen", cancelled: "Cancelled" };

export const initialsOf = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";
