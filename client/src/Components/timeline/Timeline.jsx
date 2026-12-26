import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { RxFileText, RxCalendar } from "react-icons/rx";
import { eventDayKey, groupByMonth } from "../../Helpers/timeline";

const dayParts = (key) => {
  const d = new Date(`${key}T00:00:00Z`);
  const f = (o) => d.toLocaleDateString(undefined, { ...o, timeZone: "UTC" });
  return { day: f({ day: "numeric" }), weekday: f({ weekday: "short" }), month: f({ month: "short" }) };
};

const VISIT_STATUS = {
  pending: { label: "Booked", cls: "bg-forest text-white" },
  rescheduled: { label: "Booked", cls: "bg-forest text-white" },
  completed: { label: "Seen", cls: "bg-sage-200 text-forest-600" },
  cancelled: { label: "Cancelled", cls: "bg-white text-forest-400 ring-1 ring-inset ring-sage-300 line-through" },
};

const Pill = ({ cls, children }) => (
  <span className={`inline-flex items-center h-6 px-2.5 rounded-full text-[12px] font-semibold whitespace-nowrap ${cls}`}>
    {children}
  </span>
);
Pill.propTypes = { cls: PropTypes.string.isRequired, children: PropTypes.node };

const reportPill = (e) => {
  if (e.status === "processing") return <Pill cls="bg-sage-200 text-forest-600">Reading…</Pill>;
  if (e.status !== "ready") return <Pill cls="bg-sage-200 text-forest-600">No summary</Pill>;
  if (!e.total) return null;
  return e.outOfRange ? (
    <Pill cls="bg-coral text-white">{e.outOfRange} out of range</Pill>
  ) : (
    <Pill cls="bg-sage-200 text-forest">All in range</Pill>
  );
};

// "Visit notes" for a visit with notes; for the doctor, "Write notes" on
// a visit that was seen but has none yet.
const notesLink = (event, role) => {
  const label = event.notes ? "Visit notes" : role === "doctor" && event.status === "completed" ? "Write notes" : null;
  if (!label || !event.id) return null;
  return (
    <Link
      to={`/${role}/visit/${encodeURIComponent(event.id)}/notes`}
      className="mt-1 inline-block text-[14px] font-semibold text-forest underline underline-offset-4 hover:text-coral-600"
    >
      {label}
      {role === "doctor" && event.notes === "draft" ? " (draft)" : ""}
    </Link>
  );
};

const VisitBody = ({ event, role }) => {
  const s = VISIT_STATUS[event.status] || VISIT_STATUS.pending;
  const who =
    role === "doctor"
      ? "Visit with you"
      : event.doctor
        ? `Dr. ${event.doctor.firstname} ${event.doctor.lastname}`
        : "Visit";
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="font-semibold">{who}</p>
        <Pill cls={s.cls}>{s.label}</Pill>
      </div>
      <p className="mt-0.5 text-[14px] text-forest-600">
        {[role !== "doctor" && event.doctor?.specialization, event.time, event.location].filter(Boolean).join(", ")}
      </p>
      {notesLink(event, role)}
    </>
  );
};
VisitBody.propTypes = { event: PropTypes.object.isRequired, role: PropTypes.string.isRequired };

const uploaderText = (by, role) =>
  by === "doctor" ? (role === "doctor" ? "a doctor" : "your doctor") : role === "doctor" ? "the patient" : "you";

const ReportBody = ({ event, href, role }) => (
  <>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="font-semibold">{event.title}</p>
      {reportPill(event)}
    </div>
    <p className="mt-0.5 text-[14px] text-forest-600">
      Lab report, added by {uploaderText(event.uploadedBy, role)}.
    </p>
    <p className="mt-1.5">
      <Link to={href} className="text-[14px] font-semibold text-forest underline underline-offset-4 hover:text-coral-600">
        Read report
      </Link>
    </p>
  </>
);
ReportBody.propTypes = {
  event: PropTypes.object.isRequired,
  href: PropTypes.string.isRequired,
  role: PropTypes.string.isRequired,
};

// One event on the spine: the date on the left, a marker on the line, the
// details on the right. A date shows once, on the first event of that day.
const Entry = ({ event, showDate, showMonth, role, reportHref, last }) => {
  const key = eventDayKey(event);
  const parts = dayParts(key);
  const isReport = event.type === "report";
  const Icon = isReport ? RxFileText : RxCalendar;
  const flagged = isReport && event.outOfRange > 0;
  return (
    <li className="grid grid-cols-[58px_28px_minmax(0,1fr)] sm:grid-cols-[72px_32px_minmax(0,1fr)] gap-x-2 sm:gap-x-3">
      <div className="pt-3 text-right">
        {showDate && (
          <>
            <span className="block font-display text-[26px] font-bold leading-none tracking-tight">{parts.day}</span>
            <span className="block mt-1 text-[12px] text-forest-400">
              {showMonth ? `${parts.weekday}, ${parts.month}` : parts.weekday}
            </span>
          </>
        )}
      </div>
      <div className="relative flex justify-center">
        <span aria-hidden="true" className={`absolute top-0 w-0.5 bg-sage-300 ${last ? "h-5" : "bottom-0"}`} />
        <span
          aria-hidden="true"
          className={`relative mt-2.5 h-7 w-7 sm:h-8 sm:w-8 rounded-full flex items-center justify-center ring-4 ring-sage-100 ${
            flagged ? "bg-coral text-white" : isReport ? "bg-white text-forest" : "bg-forest text-white"
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="pb-3">
        <div className="rounded-[20px] bg-white px-4 py-3.5">
          <span className="sr-only">{`${parts.weekday} ${parts.day} ${parts.month}: `}</span>
          {isReport ? <ReportBody event={event} href={reportHref(event)} role={role} /> : <VisitBody event={event} role={role} />}
        </div>
      </div>
    </li>
  );
};
Entry.propTypes = {
  event: PropTypes.object.isRequired,
  showDate: PropTypes.bool,
  showMonth: PropTypes.bool,
  role: PropTypes.string.isRequired,
  reportHref: PropTypes.func.isRequired,
  last: PropTypes.bool,
};

const EntryList = ({ events, role, reportHref, label, showMonth }) => (
  <ol aria-label={label}>
    {events.map((e, i) => (
      <Entry
        key={`${e.type}-${e.id}`}
        event={e}
        role={role}
        reportHref={reportHref}
        showMonth={showMonth}
        showDate={i === 0 || eventDayKey(events[i - 1]) !== eventDayKey(e)}
        last={i === events.length - 1}
      />
    ))}
  </ol>
);
EntryList.propTypes = {
  events: PropTypes.arrayOf(PropTypes.object).isRequired,
  role: PropTypes.string.isRequired,
  reportHref: PropTypes.func.isRequired,
  label: PropTypes.string.isRequired,
  showMonth: PropTypes.bool,
};

// Upcoming visits first, then the history month by month.
const Timeline = ({ upcoming, history, role, reportHref }) => (
  <div className="flex flex-col gap-8">
    {upcoming.length > 0 && (
      <section aria-labelledby="tl-upcoming">
        <h2 id="tl-upcoming" className="font-display text-2xl font-bold tracking-tight mb-3">Coming up</h2>
        <EntryList events={upcoming} role={role} reportHref={reportHref} label="Coming up" showMonth />
      </section>
    )}
    {groupByMonth(history).map((g) => (
      <section key={g.key} aria-labelledby={`tl-${g.key}`}>
        <h2 id={`tl-${g.key}`} className="font-display text-2xl font-bold tracking-tight mb-3">{g.label}</h2>
        <EntryList events={g.events} role={role} reportHref={reportHref} label={g.label} />
      </section>
    ))}
  </div>
);

Timeline.propTypes = {
  upcoming: PropTypes.arrayOf(PropTypes.object).isRequired,
  history: PropTypes.arrayOf(PropTypes.object).isRequired,
  role: PropTypes.oneOf(["patient", "doctor"]).isRequired,
  reportHref: PropTypes.func.isRequired,
};

export default Timeline;
