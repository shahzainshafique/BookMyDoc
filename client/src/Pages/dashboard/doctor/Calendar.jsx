import { useCallback, useEffect, useRef, useState } from "react";
import { RxChevronLeft, RxChevronRight } from "react-icons/rx";
import DoctorShell from "../../../Components/dashboard/doctor/workspace/DoctorShell";
import Avatar from "../../../Components/dashboard/doctor/workspace/Avatar";
import Modal from "../../../Components/common/Modal";
import StatusChip from "../../../Components/dashboard/doctor/workspace/StatusChip";
import useAppointmentActions from "../../../Components/dashboard/doctor/workspace/useAppointmentActions";
import useNow from "../../../Components/dashboard/doctor/workspace/useNow";
import { STATUS_LABEL, longDay, patientName, weekLabel } from "../../../Components/dashboard/doctor/workspace/format";
import useDocCall from "../../../Hooks/useDocCall";
import { addDays, dayKeyOf, hourRange, isTime, minutesOf, startOfWeek, statusKind, weekDays } from "../../../Helpers/week";

const HOUR_PX = 72;
const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const EVENT = {
  booked: "bg-forest text-white hover:bg-forest-800",
  seen: "bg-sage-200 text-forest-600 hover:bg-sage",
  cancelled: "bg-white text-forest-300 ring-1 ring-inset ring-sage-300 hover:bg-sage-50",
};
const EVENT_AVATAR = { booked: "coral", seen: "white", cancelled: "muted" };

// Same-time appointments (a cancelled one and its replacement) share the slot
// side by side.
const layoutDay = (appointments) => {
  const byTime = {};
  for (const a of appointments) (byTime[a.appointmentTime] ||= []).push(a);
  return appointments.map((a) => {
    const group = byTime[a.appointmentTime];
    return { appointment: a, index: group.indexOf(a), of: group.length };
  });
};

const Calendar = () => {
  const { getAppointmentsBetween, getProfile } = useDocCall();
  const { today, minutes } = useNow();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(today));
  const [appointments, setAppointments] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [hours, setHours] = useState([]);
  const [open, setOpen] = useState(null);
  const days = weekDays(weekStart);

  // Only the latest request may fill the grid, so a slow answer for a week
  // the doctor already left can't replace the week on screen.
  const latest = useRef(0);
  const load = useCallback(async () => {
    const request = ++latest.current;
    const res = await getAppointmentsBetween(weekStart, addDays(weekStart, 6));
    if (request !== latest.current) return;
    setLoadError(res.error || "");
    setAppointments(res.appointments);
  }, [getAppointmentsBetween, weekStart]);

  useEffect(() => {
    setAppointments(null);
    load();
  }, [load]);

  useEffect(() => {
    getProfile()
      .then((doctor) => setHours(doctor?.availableSlots || []))
      .catch(() => {});
  }, [getProfile]);

  const { requestCancel, openReschedule, dialogs } = useAppointmentActions(load);

  const list = appointments || [];
  const [firstHour, lastHour] = hourRange(hours, list.map((a) => a.appointmentTime));
  const gridHeight = (lastHour - firstHour) * HOUR_PX;
  const top = (time) => ((minutesOf(time) - firstHour * 60) / 60) * HOUR_PX;
  const todayIndex = days.indexOf(today);
  const showNow = todayIndex >= 0 && minutes >= firstHour * 60 && minutes <= lastHour * 60;
  const nowTop = ((minutes - firstHour * 60) / 60) * HOUR_PX;
  const nowLabel = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  const counts = { booked: 0, seen: 0, cancelled: 0 };
  list.forEach((a) => (counts[statusKind(a.appointmentStatus)] += 1));

  const act = (fn) => () => {
    const a = open;
    setOpen(null);
    fn(a);
  };

  return (
    <DoctorShell>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">
            Calendar
          </h1>
          <p className="mt-2 text-[15px] text-forest-600" aria-live="polite">
            {appointments
              ? `${counts.booked} booked, ${counts.seen} seen, ${counts.cancelled} cancelled this week`
              : "Loading the week…"}
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-full bg-white">
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => setWeekStart((w) => addDays(w, -7))}
            className="h-10 w-10 rounded-full flex items-center justify-center hover:bg-sage-100"
          >
            <RxChevronLeft aria-hidden="true" />
          </button>
          <span className="text-sm font-semibold px-2 min-w-[120px] text-center" data-testid="week-label">
            {weekLabel(days[0], days[6])}
          </span>
          <button
            type="button"
            aria-label="Next week"
            onClick={() => setWeekStart((w) => addDays(w, 7))}
            className="h-10 w-10 rounded-full flex items-center justify-center hover:bg-sage-100"
          >
            <RxChevronRight aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setWeekStart(startOfWeek(today))}
            disabled={weekStart === startOfWeek(today)}
            className="h-10 px-4 rounded-full bg-forest text-white text-sm font-semibold disabled:bg-sage-100 disabled:text-forest-300"
          >
            This week
          </button>
        </div>
      </header>

      <section className="rounded-[28px] bg-white p-4 sm:p-6" aria-label={`Week of ${weekLabel(days[0], days[6])}`}>
        {loadError && (
          <div className="mb-4 rounded-2xl bg-coral-100 p-4 flex items-center justify-between gap-3">
            <span>{loadError}</span>
            <button type="button" onClick={load} className="h-10 px-4 rounded-full bg-white text-sm font-semibold">
              Try again
            </button>
          </div>
        )}
        <div className="flex flex-wrap gap-4 text-[13px] text-forest-600 mb-4">
          <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded-[5px] bg-forest" />Booked</span>
          <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded-[5px] bg-sage-200 ring-1 ring-inset ring-sage-300" />Seen</span>
          <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded-[5px] bg-white ring-1 ring-inset ring-sage-300" />Cancelled</span>
        </div>
        <div className="overflow-x-auto -mx-1 px-1">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] gap-1.5 mb-3">
              <span />
              {days.map((day, i) => {
                const isToday = day === today;
                return (
                  <div
                    key={day}
                    className={`h-14 rounded-2xl flex flex-col items-center justify-center ${
                      isToday ? "bg-forest text-white" : ""
                    }`}
                    aria-current={isToday ? "date" : undefined}
                  >
                    <span className={`text-xs ${isToday ? "text-forest-200" : "text-forest-400"}`}>{SHORT[i]}</span>
                    <span className="text-xl font-semibold leading-tight">{Number(day.slice(8))}</span>
                  </div>
                );
              })}
            </div>
            <div className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))] gap-1.5" style={{ height: gridHeight + 8 }}>
              <div className="relative">
                {Array.from({ length: lastHour - firstHour + 1 }, (_, i) => (
                  <span
                    key={i}
                    className="absolute right-3 text-xs text-forest-400 tabular-nums -translate-y-1/2"
                    style={{ top: i * HOUR_PX }}
                  >
                    {String(firstHour + i).padStart(2, "0")}:00
                  </span>
                ))}
              </div>
              {Array.from({ length: lastHour - firstHour + 1 }, (_, i) => (
                <div
                  key={`line-${i}`}
                  aria-hidden="true"
                  className="absolute left-[62px] right-0 border-t border-sage-100"
                  style={{ top: i * HOUR_PX }}
                />
              ))}
              {days.map((day) => {
                const dayList = list.filter((a) => dayKeyOf(a.appointmentDate) === day);
                return (
                  <div
                    key={day}
                    className={`relative rounded-2xl ${day === today ? "bg-sage-50" : ""}`}
                    style={{ height: gridHeight }}
                  >
                    {layoutDay(dayList.filter((a) => isTime(a.appointmentTime))).map(({ appointment: a, index, of }) => {
                      const kind = statusKind(a.appointmentStatus);
                      return (
                        <button
                          key={a.appointmentId || a._id}
                          type="button"
                          onClick={() => setOpen(a)}
                          aria-label={`${patientName(a)}, ${a.appointmentTime}, ${STATUS_LABEL[kind]}`}
                          data-testid="calendar-event"
                          data-kind={kind}
                          className={`absolute rounded-xl px-2 flex items-center gap-2 text-left overflow-hidden transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-coral ${EVENT[kind]}`}
                          style={{
                            top: top(a.appointmentTime) + 2,
                            height: HOUR_PX / 2 - 4,
                            left: `calc(${(index / of) * 100}% + 2px)`,
                            width: `calc(${100 / of}% - 4px)`,
                          }}
                        >
                          <Avatar name={patientName(a)} tone={EVENT_AVATAR[kind]} size="sm" />
                          <span className="min-w-0">
                            <span className={`block truncate text-[12.5px] font-semibold leading-[15px] ${kind === "cancelled" ? "line-through" : ""}`}>
                              {patientName(a)}
                            </span>
                            <span className="block text-[11px] leading-[14px] opacity-80 tabular-nums">
                              {a.appointmentTime}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
              {showNow && (
                <div aria-hidden="true">
                  <div className="absolute left-[56px] right-0 h-0.5 bg-coral/40" style={{ top: nowTop - 1 }} />
                  <span
                    className="absolute left-0 w-[50px] h-5 rounded-full bg-coral text-white text-[11px] font-bold flex items-center justify-center"
                    style={{ top: nowTop - 10 }}
                  >
                    {nowLabel}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
        {appointments && list.length === 0 && !loadError && (
          <p className="mt-4 text-center text-forest-400">No appointments this week.</p>
        )}
      </section>

      <Modal isOpen={!!open} onClose={() => setOpen(null)} title={open ? patientName(open) : ""}>
        {open && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <StatusChip kind={statusKind(open.appointmentStatus)} />
              <span className="text-forest-600">
                {longDay(dayKeyOf(open.appointmentDate))} at {open.appointmentTime}
              </span>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-forest-400">Where</dt>
              <dd>{open.appointmentLocation || "Clinic"}</dd>
              {open.patient?.phonenumber && (
                <>
                  <dt className="text-forest-400">Phone</dt>
                  <dd>{open.patient.phonenumber}</dd>
                </>
              )}
              {open.patient?.email && (
                <>
                  <dt className="text-forest-400">Email</dt>
                  <dd className="truncate">{open.patient.email}</dd>
                </>
              )}
            </dl>
            {statusKind(open.appointmentStatus) === "booked" && !open.patient && (
              <p className="text-sm text-forest-400">This patient&apos;s record is gone, so the visit can&apos;t be changed.</p>
            )}
            {statusKind(open.appointmentStatus) === "booked" && open.patient && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={act(openReschedule)}
                  className="h-11 px-5 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-800"
                >
                  Reschedule
                </button>
                <button
                  type="button"
                  onClick={act(requestCancel)}
                  className="h-11 px-5 rounded-full bg-coral-100 text-forest text-sm font-semibold hover:bg-coral-300"
                >
                  Cancel appointment
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
      {dialogs}
    </DoctorShell>
  );
};

export default Calendar;
