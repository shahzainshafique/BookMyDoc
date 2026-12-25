import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import DoctorShell from "../../../Components/dashboard/doctor/workspace/DoctorShell";
import BarChart from "../../../Components/dashboard/doctor/workspace/BarChart";
import useNow from "../../../Components/dashboard/doctor/workspace/useNow";
import useDocCall from "../../../Hooks/useDocCall";
import { busiestHours, statusBreakdown, visitsPerWeekday, weeklyTrend } from "../../../Helpers/doctorStats";
import { statusKind } from "../../../Helpers/week";

const WEEKS = 8;
const DAY_NAMES = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };
const shortDate = (key) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

const Panel = ({ title, note, children, className = "" }) => (
  <section className={`rounded-[28px] bg-white p-5 sm:p-6 ${className}`}>
    <div className="flex items-baseline justify-between gap-3 mb-5">
      <h2 className="font-display text-xl font-bold tracking-[-0.03em]">{title}</h2>
      {note && <span className="text-sm text-forest-400">{note}</span>}
    </div>
    {children}
  </section>
);

Panel.propTypes = {
  title: PropTypes.string.isRequired,
  note: PropTypes.string,
  children: PropTypes.node,
  className: PropTypes.string,
};

const Statistics = () => {
  const { getAllAppointments } = useDocCall();
  const { today } = useNow();
  const [appointments, setAppointments] = useState(null);
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    const res = await getAllAppointments();
    setLoadError(res.error || "");
    setAppointments(res.appointments);
  }, [getAllAppointments]);

  useEffect(() => {
    load();
  }, [load]);

  const list = appointments || [];
  const status = statusBreakdown(list);
  const total = list.length;
  const visits = status.booked + status.seen;
  const patients = new Set(
    list
      .filter((a) => statusKind(a.appointmentStatus) !== "cancelled" && a.patient)
      .map((a) => a.patient._id || a.patient)
  ).size;
  const cancelRate = total ? Math.round((status.cancelled / total) * 100) : 0;

  const trend = weeklyTrend(list, today, WEEKS).map((w, i) => ({
    key: w.weekStart,
    label: shortDate(w.weekStart),
    title: i === WEEKS - 1 ? `This week (from ${shortDate(w.weekStart)})` : `Week of ${shortDate(w.weekStart)}`,
    value: w.count,
  }));
  const weekdays = visitsPerWeekday(list).map((d) => ({ label: d.label, title: DAY_NAMES[d.label], value: d.count }));
  const hours = busiestHours(list).map((h) => ({
    label: `${String(h.hour).padStart(2, "0")}`,
    title: `${String(h.hour).padStart(2, "0")}:00 to ${String(h.hour + 1).padStart(2, "0")}:00`,
    value: h.count,
  }));
  const busiest = weekdays.reduce((a, b) => (b.value > a.value ? b : a), weekdays[0]);

  const tiles = [
    { label: "Visits", value: visits, note: "booked and seen", tone: "bg-coral text-white", sub: "text-white/85" },
    { label: "Seen", value: status.seen, note: "visits completed", tone: "bg-white", sub: "text-forest-400" },
    { label: "Patients", value: patients, note: "different people", tone: "bg-sage", sub: "text-forest-600" },
    { label: "Cancelled", value: `${cancelRate}%`, note: `${status.cancelled} of ${total} appointments`, tone: "bg-white", sub: "text-forest-400" },
  ];

  const breakdown = [
    { key: "seen", label: "Seen", bar: "bg-forest" },
    { key: "booked", label: "Booked", bar: "bg-forest-600" },
    { key: "cancelled", label: "Cancelled", bar: "bg-coral" },
  ];

  return (
    <DoctorShell>
      <header>
        <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">Statistics</h1>
        <p className="mt-2 text-[15px] text-forest-600">
          {appointments
            ? total
              ? `Everything since your first appointment. ${busiest.value ? `${busiest.title} is your busiest day.` : ""}`
              : "Your numbers appear here once patients start booking."
            : "Loading…"}
        </p>
      </header>

      {loadError && (
        <div className="rounded-2xl bg-coral-100 p-4 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button type="button" onClick={load} className="h-10 px-4 rounded-full bg-white text-sm font-semibold">
            Try again
          </button>
        </div>
      )}

      <section className="grid gap-4 grid-cols-2 xl:grid-cols-4" aria-label="Totals">
        {tiles.map((t) => (
          <div key={t.label} className={`rounded-[28px] p-6 min-h-[150px] flex flex-col justify-between ${t.tone}`}>
            <span className={`text-sm ${t.sub}`}>{t.label}</span>
            <span className="font-display text-[40px] sm:text-[52px] font-bold tracking-[-0.05em] leading-[0.95]" data-testid={`total-${t.label.toLowerCase()}`}>
              {appointments ? t.value : "…"}
            </span>
            <span className={`text-[13px] ${t.sub}`}>{t.note}</span>
          </div>
        ))}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Visits per week" note={`Last ${WEEKS} weeks`}>
          <BarChart data={trend} highlight={WEEKS - 1} height={200} label={`Visits per week, last ${WEEKS} weeks`} showValues />
        </Panel>
        <Panel title="How appointments ended" note={`${total} in total`}>
          <ul className="flex flex-col gap-5">
            {breakdown.map((b) => {
              const n = status[b.key];
              const pct = total ? Math.round((n / total) * 100) : 0;
              return (
                <li key={b.key}>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="font-semibold">{b.label}</span>
                    <span className="text-forest-600 tabular-nums">
                      {n} <span className="text-forest-400">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-sage-100 overflow-hidden" aria-hidden="true">
                    <div className={`h-full rounded-full ${b.bar}`} style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Busiest days" note="All visits by weekday">
          <BarChart
            data={weekdays}
            highlight={busiest.value ? weekdays.indexOf(busiest) : -1}
            height={180}
            label="Visits by weekday"
            showValues
          />
        </Panel>
        <Panel title="Busiest hours" note="Visits by starting hour">
          {hours.length ? (
            <BarChart data={hours} height={180} label="Visits by starting hour" showValues />
          ) : (
            <p className="text-forest-400">No visits yet.</p>
          )}
        </Panel>
      </div>
    </DoctorShell>
  );
};

export default Statistics;
