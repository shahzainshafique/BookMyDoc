import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DoctorShell from "../../../Components/dashboard/doctor/workspace/DoctorShell";
import JoinVisitLink from "../../../Components/video/JoinVisitLink";
import Avatar from "../../../Components/dashboard/doctor/workspace/Avatar";
import BarChart from "../../../Components/dashboard/doctor/workspace/BarChart";
import StatusChip from "../../../Components/dashboard/doctor/workspace/StatusChip";
import useAppointmentActions from "../../../Components/dashboard/doctor/workspace/useAppointmentActions";
import useNow from "../../../Components/dashboard/doctor/workspace/useNow";
import { longDay, patientName } from "../../../Components/dashboard/doctor/workspace/format";
import useDocCall from "../../../Hooks/useDocCall";
import { dayKeyOf, minutesOf, nextUp, startOfWeek, statusKind, weekDays } from "../../../Helpers/week";

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const inMinutes = (from, to) => {
  const diff = to - from;
  if (diff <= 0) return "Now";
  if (diff < 60) return `In ${diff} min`;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return m ? `In ${h} h ${m} min` : `In ${h} h`;
};

const DoctorDashboard = () => {
  const { getAppointmentsBetween, getStats } = useDocCall();
  const { today, minutes } = useNow();
  const days = weekDays(startOfWeek(today));
  const [week, setWeek] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [stats, setStats] = useState(null);

  const load = useCallback(async () => {
    const res = await getAppointmentsBetween(days[0], days[6]);
    setLoadError(res.error || "");
    setWeek(res.appointments);
    getStats()
      .then(setStats)
      .catch(() => setStats(null));
    // days[0] changes only when the week does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getAppointmentsBetween, getStats, days[0]]);

  useEffect(() => {
    load();
  }, [load]);

  const { requestCancel, openReschedule, dialogs } = useAppointmentActions(load);

  const list = week || [];
  const todays = list
    .filter((a) => dayKeyOf(a.appointmentDate) === today)
    .sort((a, b) => minutesOf(a.appointmentTime) - minutesOf(b.appointmentTime));
  const next = nextUp(todays, minutes);
  const seenToday = todays.filter((a) => statusKind(a.appointmentStatus) === "seen").length;
  const toGo = todays.filter((a) => statusKind(a.appointmentStatus) === "booked").length;
  const seenWeek = list.filter((a) => statusKind(a.appointmentStatus) === "seen").length;
  const cancelledWeek = list.filter((a) => statusKind(a.appointmentStatus) === "cancelled").length;
  const perDay = days.map((day, i) => ({
    key: day,
    label: DAY_LETTERS[i],
    title: DAY_NAMES[i],
    value: list.filter(
      (a) => dayKeyOf(a.appointmentDate) === day && statusKind(a.appointmentStatus) !== "cancelled"
    ).length,
  }));
  const weekTotal = perDay.reduce((n, d) => n + d.value, 0);
  const statValue = (key) => (stats ? stats[key] ?? 0 : "…");

  return (
    <DoctorShell>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">
            {longDay(today)}
          </h1>
          <p className="mt-2 text-[15px] text-forest-600">
            <span data-testid="stat-patients">{statValue("patients")}</span> patients,{" "}
            <span data-testid="stat-upcoming">{statValue("upcoming")}</span> upcoming visits,{" "}
            <span data-testid="stat-completed">{statValue("completed")}</span> seen in total
          </p>
        </div>
        <Link
          to="/addappointment"
          className="h-12 px-6 rounded-full bg-forest text-white text-sm font-semibold flex items-center hover:bg-forest-800"
        >
          New appointment
        </Link>
      </header>

      <section className="grid gap-4 grid-cols-2 xl:grid-cols-[1.25fr_1fr_1fr_1.3fr]" aria-label="Today at a glance">
        <div className="col-span-2 xl:col-span-1 rounded-[28px] bg-coral text-white p-6 min-h-[178px] flex flex-col justify-between gap-4">
          {next ? (
            <>
              <span className="text-sm font-medium">Next patient at {next.appointmentTime}</span>
              <span className="font-display text-[34px] font-bold tracking-[-0.03em] leading-none">
                {patientName(next)}
              </span>
              <span className="flex flex-wrap gap-2">
                <span className="text-[12.5px] font-semibold px-3 py-1.5 rounded-full bg-white/20">
                  {next.appointmentLocation || "Clinic"}
                </span>
                <span className="text-[12.5px] font-semibold px-3 py-1.5 rounded-full bg-white/20">
                  {inMinutes(minutes, minutesOf(next.appointmentTime))}
                </span>
              </span>
            </>
          ) : (
            <>
              <span className="text-sm font-medium">Next patient</span>
              <span className="font-display text-[28px] font-bold tracking-[-0.03em] leading-tight">
                {week ? "No one else today" : "…"}
              </span>
              <Link to="/doctor/calendar" className="text-sm font-semibold underline underline-offset-4">
                Open the calendar
              </Link>
            </>
          )}
        </div>
        <div className="rounded-[28px] bg-white p-6 min-h-[178px] flex flex-col justify-between">
          <span className="text-sm text-forest-400">Today</span>
          <span data-testid="stat-today" className="font-display text-[52px] sm:text-[64px] font-bold tracking-[-0.05em] leading-[0.9]">
            {statValue("today")}
          </span>
          <span className="text-[13px] text-forest-400">
            {seenToday} seen, {toGo} to go
          </span>
        </div>
        <div className="rounded-[28px] bg-sage p-6 min-h-[178px] flex flex-col justify-between">
          <span className="text-sm text-forest-600">Seen this week</span>
          <span className="font-display text-[52px] sm:text-[64px] font-bold tracking-[-0.05em] leading-[0.9]">{seenWeek}</span>
          <span className="text-[13px] text-forest-600">{cancelledWeek} cancelled</span>
        </div>
        <div className="col-span-2 xl:col-span-1 rounded-[28px] bg-white p-6 min-h-[178px]">
          <div className="flex justify-between text-sm text-forest-400 mb-3">
            <span>Visits per day</span>
            <span className="text-forest font-semibold">{weekTotal}</span>
          </div>
          <BarChart data={perDay} highlight={days.indexOf(today)} height={96} label="Visits per day this week" />
        </div>
      </section>

      <section className="rounded-[28px] bg-white p-5 sm:p-6" aria-labelledby="today-heading">
        <div className="flex items-center justify-between mb-4">
          <h2 id="today-heading" className="font-display text-[22px] font-bold tracking-[-0.03em]">
            Today&apos;s appointments
          </h2>
          <Link to="/doctor/calendar" className="text-sm font-semibold text-forest-600 hover:text-forest">
            See the week
          </Link>
        </div>
        {loadError && (
          <div className="rounded-2xl bg-coral-100 text-forest p-4 flex items-center justify-between gap-3">
            <span>{loadError}</span>
            <button type="button" onClick={load} className="h-10 px-4 rounded-full bg-white text-sm font-semibold">
              Try again
            </button>
          </div>
        )}
        {!loadError && week && todays.length === 0 && (
          <div className="rounded-3xl bg-sage-50 py-14 flex flex-col items-center gap-3 text-center">
            <p className="font-display text-2xl font-bold tracking-tight">No appointments today</p>
            <p className="text-forest-400">Book one now, or enjoy the quiet.</p>
            <Link to="/addappointment" className="mt-2 h-11 px-5 rounded-full bg-forest text-white text-sm font-semibold flex items-center">
              New appointment
            </Link>
          </div>
        )}
        <ul className="flex flex-col gap-2" data-testid="today-list">
          {todays.map((a) => {
            const kind = statusKind(a.appointmentStatus);
            const isNext = next && a.appointmentId === next.appointmentId;
            return (
              <li
                key={a.appointmentId || a._id}
                className={`flex flex-wrap items-center gap-4 rounded-[20px] px-4 py-3 ${
                  isNext ? "bg-sage-200" : "bg-sage-50"
                }`}
              >
                <span className="w-14 font-semibold tabular-nums text-[15px]">{a.appointmentTime}</span>
                <Avatar name={patientName(a)} tone={kind === "booked" ? "coral" : kind === "seen" ? "white" : "muted"} />
                <span className="flex-1 min-w-[140px]">
                  <span className={`block font-semibold ${kind === "cancelled" ? "line-through text-forest-300" : ""}`}>
                    {patientName(a)}
                  </span>
                  <span className="text-[13px] text-forest-400">{a.appointmentLocation || "Clinic"}</span>
                </span>
                <StatusChip kind={kind} />
                {kind === "booked" && a.patient && (
                  <span className="flex flex-wrap gap-2">
                    <JoinVisitLink appt={a} role="doctor" />
                    <button
                      type="button"
                      onClick={() => openReschedule(a)}
                      className="h-10 px-4 rounded-full bg-white text-sm font-semibold hover:bg-sage-100"
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => requestCancel(a)}
                      className="h-10 px-4 rounded-full text-sm font-semibold text-forest-600 hover:bg-white"
                    >
                      Cancel
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      {dialogs}
    </DoctorShell>
  );
};

export default DoctorDashboard;
