// Builds the emails sent when an appointment is booked, cancelled or moved.
// Both people get one: the person who made the change as a confirmation,
// the other as a notice. Pure: no database, no sending.

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// Appointment days are stored as UTC midnight, so read them in UTC.
const formatWhen = ({ appointmentDate, appointmentTime }) => {
  const d = new Date(appointmentDate);
  const day = DAYS[d.getUTCDay()];
  const month = MONTHS[d.getUTCMonth()];
  const date = d.getUTCDate();
  return {
    long: `${day} ${date} ${month} ${d.getUTCFullYear()} at ${appointmentTime}`,
    short: `${day.slice(0, 3)} ${date} ${month.slice(0, 3)}, ${appointmentTime}`,
  };
};

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const fullName = (p) => `${p.firstname} ${p.lastname}`.trim();

// What each person reads, by event and by who made the change.
const COPY = {
  booked: {
    patient: (c) => ({
      subject: `Booked: ${c.doc}, ${c.when.short}`,
      line:
        c.actor === "patient"
          ? `You're booked with ${c.doc}${c.specialty} on ${c.when.long}${c.place}.`
          : `${c.doc} booked a visit for you on ${c.when.long}${c.place}.`,
    }),
    doctor: (c) => ({
      subject: `New appointment: ${c.pat}, ${c.when.short}`,
      line:
        c.actor === "patient"
          ? `${c.pat} booked a visit with you on ${c.when.long}${c.place}.`
          : `You booked ${c.pat} in on ${c.when.long}${c.place}.`,
    }),
  },
  cancelled: {
    patient: (c) => ({
      subject: `Cancelled: ${c.doc}, ${c.when.short}`,
      line:
        c.actor === "patient"
          ? `You cancelled your visit with ${c.doc} on ${c.when.long}.`
          : `${c.doc} cancelled your visit on ${c.when.long}. You can book another time whenever suits you.`,
    }),
    doctor: (c) => ({
      subject: `Cancelled: ${c.pat}, ${c.when.short}`,
      line:
        c.actor === "patient"
          ? `${c.pat} cancelled their visit on ${c.when.long}. The time is open again.`
          : `You cancelled ${c.pat}'s visit on ${c.when.long}. The time is open again.`,
    }),
  },
  rescheduled: {
    patient: (c) => ({
      subject: `Moved: ${c.doc}, now ${c.when.short}`,
      line:
        c.actor === "patient"
          ? `You moved your visit with ${c.doc} from ${c.was.long} to ${c.when.long}.`
          : `${c.doc} moved your visit from ${c.was.long} to ${c.when.long}.`,
    }),
    doctor: (c) => ({
      subject: `Moved: ${c.pat}, now ${c.when.short}`,
      line:
        c.actor === "patient"
          ? `${c.pat} moved their visit from ${c.was.long} to ${c.when.long}.`
          : `You moved ${c.pat}'s visit from ${c.was.long} to ${c.when.long}.`,
    }),
  },
};

const LINKS = {
  patient: { path: "/patient/appointments", label: "See your appointments" },
  doctor: { path: "/docdash", label: "Open your dashboard" },
};

const render = (role, { subject, line }, appUrl) => {
  const link = appUrl ? { ...LINKS[role], href: `${appUrl.replace(/\/$/, "")}${LINKS[role].path}` } : null;
  const text = [line, link ? `${link.label}: ${link.href}` : null, "BookMyDoc"].filter(Boolean).join("\n\n");
  const html = [
    `<p>${escapeHtml(line)}</p>`,
    link ? `<p><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></p>` : "",
    `<p style="color:#5b6b64">BookMyDoc</p>`,
  ].join("");
  return { subject, text, html };
};

// event: "booked" | "cancelled" | "rescheduled"; actor: "patient" | "doctor".
// previous ({ appointmentDate, appointmentTime }) is needed for "rescheduled".
// Returns { messages: [{ to, subject, text, html }], skipped: [{ who, reason, subject }] }.
const buildMessages = (event, { doctor, patient, appointment, previous, actor, appUrl }) => {
  const c = {
    actor,
    doc: `Dr. ${fullName(doctor)}`,
    pat: fullName(patient),
    specialty: doctor.specialization ? ` (${doctor.specialization})` : "",
    place: appointment.appointmentLocation ? `, at ${appointment.appointmentLocation}` : "",
    when: formatWhen(appointment),
    was: previous ? formatWhen(previous) : null,
  };
  const messages = [];
  const skipped = [];
  for (const [who, person] of [["patient", patient], ["doctor", doctor]]) {
    const copy = COPY[event][who](c);
    if (person.isDemo) skipped.push({ who, reason: "demo account", subject: copy.subject });
    else if (!person.email) skipped.push({ who, reason: "no email address", subject: copy.subject });
    else messages.push({ to: person.email, ...render(who, copy, appUrl) });
  }
  return { messages, skipped };
};

module.exports = { buildMessages, formatWhen };
