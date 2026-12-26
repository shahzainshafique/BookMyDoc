import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bounce, toast } from "react-toastify";
import PropTypes from "prop-types";

import SlotPicker from "../../../Components/common/SlotPicker";
import Modal from "../../../Components/common/Modal";
import JoinVisitLink from "../../../Components/video/JoinVisitLink";
import PatientShell from "../../../Components/dashboard/patient/workspace/PatientShell";
import usePatientCall from "../../../Hooks/usePatientCall";
import { localDayKey } from "../../../Helpers/dates";
import { splitVisits, visitDayKey } from "../../../Helpers/visits";

const toastOptions = {
  position: "top-center",
  autoClose: 1500,
  hideProgressBar: true,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  theme: "light",
  transition: Bounce,
};

const nowHHMM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

// Parts of a stored date, read as that calendar day whatever the time zone.
const dayParts = (storedDate) => {
  const key = visitDayKey(storedDate);
  if (!key) return null;
  const date = new Date(`${key}T00:00:00Z`);
  const part = (options) => date.toLocaleDateString(undefined, { ...options, timeZone: "UTC" });
  return {
    weekday: part({ weekday: "short" }),
    day: part({ day: "numeric" }),
    month: part({ month: "short" }),
    long: part({ weekday: "long", day: "numeric", month: "long" }),
  };
};

const doctorName = (appt) =>
  appt.doctor ? `Dr. ${appt.doctor.firstname} ${appt.doctor.lastname}` : "your doctor";

const STATUS = {
  pending: { label: "booked", style: "bg-forest text-white" },
  rescheduled: { label: "rescheduled", style: "bg-forest text-white" },
  completed: { label: "completed", style: "bg-sage-200 text-forest-600" },
  cancelled: { label: "cancelled", style: "bg-white text-forest-400 ring-1 ring-inset ring-sage-300" },
};

const StatusPill = ({ status }) => {
  const s = STATUS[status] || { label: status || "unknown", style: "bg-sage-100 text-forest-600" };
  return (
    <span className={`inline-flex items-center h-7 px-3 rounded-full text-xs font-semibold capitalize ${s.style}`}>
      {s.label}
    </span>
  );
};

StatusPill.propTypes = { status: PropTypes.string };

const apptShape = PropTypes.shape({
  doctor: PropTypes.shape({
    _id: PropTypes.string,
    firstname: PropTypes.string,
    lastname: PropTypes.string,
    specialization: PropTypes.string,
  }),
  appointmentDate: PropTypes.string,
  appointmentTime: PropTypes.string,
  appointmentLocation: PropTypes.string,
  appointmentStatus: PropTypes.string,
});

// An upcoming visit: a date block like a ticket stub, the doctor, and actions.
const UpcomingCard = ({ appt, onReschedule, onCancel, first }) => {
  const day = dayParts(appt.appointmentDate);
  return (
    <li
      className="rounded-[28px] bg-white p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-4"
      data-testid="appointment"
    >
      <div
        className={`flex-none w-full sm:w-[92px] h-14 sm:h-[92px] rounded-[22px] flex sm:flex-col items-center justify-center gap-2 sm:gap-0 ${
          first ? "bg-coral text-white" : "bg-sage text-forest"
        }`}
      >
        <span className={`text-[13px] ${first ? "text-white/85" : "text-forest-600"}`}>{day?.weekday}</span>
        <span className="font-display text-[28px] sm:text-[34px] font-bold leading-none tracking-[-0.04em]">{day?.day || "?"}</span>
        <span className={`text-[13px] ${first ? "text-white/85" : "text-forest-600"}`}>{day?.month}</span>
      </div>
      <div className="flex-1 min-w-0 px-1">
        <h3 className="font-display text-xl font-bold tracking-[-0.02em] truncate">{doctorName(appt)}</h3>
        <p className="text-[14.5px] text-forest-600">
          {appt.doctor?.specialization || "General practice"}
        </p>
        <p className="mt-1 text-[14.5px]">
          <span className="font-semibold tabular-nums">{appt.appointmentTime || "Time not set"}</span>
          <span className="text-forest-400"> at {appt.appointmentLocation || "the clinic"}</span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-1 sm:pr-2">
        <StatusPill status={appt.appointmentStatus} />
        <JoinVisitLink appt={appt} role="patient" />
        {appt.doctor?._id && (
          <Link
            to={`/patient/messages?with=${appt.doctor._id}`}
            className="h-10 px-4 inline-flex items-center rounded-full bg-sage-100 text-sm font-semibold hover:bg-sage-200"
          >
            Message
          </Link>
        )}
        <button
          type="button"
          onClick={() => onReschedule(appt)}
          className="h-10 px-4 rounded-full bg-sage-100 text-sm font-semibold hover:bg-sage-200"
        >
          Reschedule
        </button>
        <button
          type="button"
          onClick={() => onCancel(appt)}
          className="h-10 px-4 rounded-full text-sm font-semibold text-forest-600 hover:bg-coral-100"
        >
          Cancel
        </button>
      </div>
    </li>
  );
};

UpcomingCard.propTypes = {
  appt: apptShape.isRequired,
  onReschedule: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  first: PropTypes.bool,
};

const PastRow = ({ appt }) => {
  const day = dayParts(appt.appointmentDate);
  const cancelled = appt.appointmentStatus === "cancelled";
  return (
    <li className="flex items-center gap-4 py-3 px-2 sm:px-3" data-testid="appointment">
      <span className="w-[56px] sm:w-[88px] flex-none text-sm text-forest-400 tabular-nums">
        {day ? `${day.day} ${day.month}` : "No date"}
      </span>
      <span className="flex-1 min-w-0">
        <span className={`block font-semibold truncate ${cancelled ? "line-through text-forest-400" : ""}`}>
          {doctorName(appt)}
        </span>
        <span className="block text-[13px] text-forest-400">
          {appt.doctor?.specialization || "General practice"}, {appt.appointmentTime || "no time"}
        </span>
      </span>
      {/* A visit earlier today that hasn't been closed can still be joined. */}
      <JoinVisitLink appt={appt} role="patient" />
      <StatusPill status={appt.appointmentStatus} />
    </li>
  );
};

PastRow.propTypes = { appt: apptShape.isRequired };

const MyAppointments = () => {
  const { getMyAppointments, getSlots, cancelAppointment, rescheduleAppointment } = usePatientCall();

  const [appointments, setAppointments] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [slot, setSlot] = useState({ date: "", time: "" });
  const [slotRefresh, setSlotRefresh] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reloads keep the list on screen, so nothing flashes after a change.
  const loadAppointments = useCallback(async () => {
    const data = await getMyAppointments();
    setLoadFailed(!data || data.error !== undefined);
    setAppointments(data?.appointments || []);
    setLoaded(true);
    // getMyAppointments is recreated each render; load once and after changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const { upcoming, past } = splitVisits(appointments, localDayKey(), nowHHMM());

  const confirmCancel = async () => {
    const appointment = cancelTarget;
    if (!appointment || isSubmitting) return;
    setIsSubmitting(true);
    const res = await cancelAppointment({
      appointmentId: appointment.appointmentId,
      doctorId: appointment.doctor?._id,
    });
    setIsSubmitting(false);
    setCancelTarget(null);
    if (res?.error) toast.error(res.error, toastOptions);
    else toast.success("Appointment cancelled.", toastOptions);
    loadAppointments();
  };

  const openReschedule = (appointment) => {
    setRescheduleTarget(appointment);
    setSlot({ date: visitDayKey(appointment.appointmentDate) || localDayKey(), time: "" });
  };

  const closeReschedule = () => {
    setRescheduleTarget(null);
    setSlot({ date: "", time: "" });
  };

  const onReschedule = async (e) => {
    e.preventDefault();
    if (!slot.time || isSubmitting) return;
    setIsSubmitting(true);
    const res = await rescheduleAppointment({
      appointmentId: rescheduleTarget.appointmentId,
      doctorId: rescheduleTarget.doctor?._id,
      newAppointmentDate: slot.date,
      newAppointmentTime: slot.time,
    });
    setIsSubmitting(false);
    if (res?.error) {
      toast.error(res.error, toastOptions);
      // The slot may have just been taken; show the day as it is now.
      setSlot((s) => ({ ...s, time: "" }));
      setSlotRefresh((n) => n + 1);
      return;
    }
    toast.success("Appointment rescheduled!", toastOptions);
    closeReschedule();
    loadAppointments();
  };

  const findDoctor = (
    <Link
      to="/patientdash"
      className="inline-flex items-center h-11 px-5 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-800"
    >
      Find a doctor
    </Link>
  );

  return (
    <PatientShell>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">
            My appointments
          </h1>
          <p className="mt-2 text-[15px] text-forest-600" aria-live="polite">
            {!loaded
              ? "Loading your visits…"
              : upcoming.length
              ? `${upcoming.length} coming up, ${past.length} in the past`
              : "Nothing coming up right now."}
          </p>
        </div>
      </header>

      {!loaded ? null : loadFailed ? (
        <div className="rounded-[28px] bg-coral-100 p-5 flex items-center justify-between gap-3">
          <span>Couldn&apos;t load your appointments.</span>
          <button
            type="button"
            onClick={loadAppointments}
            className="h-10 px-4 rounded-full bg-white text-sm font-semibold"
          >
            Try again
          </button>
        </div>
      ) : appointments.length === 0 ? (
        <div className="rounded-[28px] bg-white p-6 sm:p-8 flex flex-col items-start gap-4">
          <div>
            <p className="font-display text-2xl font-bold tracking-[-0.03em]">No appointments yet</p>
            <p className="text-forest-600 mt-1">Choose a doctor and pick an open time to book your first visit.</p>
          </div>
          {findDoctor}
        </div>
      ) : (
        <>
          <section data-testid="upcoming" aria-labelledby="upcoming-heading">
            <h2 id="upcoming-heading" className="font-display text-xl font-bold tracking-[-0.03em] mb-3 px-1">
              Upcoming <span className="text-forest-400 font-geist text-base font-medium">({upcoming.length})</span>
            </h2>
            {upcoming.length === 0 ? (
              <div className="rounded-[28px] bg-white p-6 flex flex-wrap items-center justify-between gap-4">
                <p className="text-forest-600">Nothing coming up. Book your next visit when you need one.</p>
                {findDoctor}
              </div>
            ) : (
              <ul className="flex flex-col gap-3">
                {upcoming.map((appt, i) => (
                  <UpcomingCard
                    key={appt.appointmentId || appt._id}
                    appt={appt}
                    first={i === 0}
                    onReschedule={openReschedule}
                    onCancel={setCancelTarget}
                  />
                ))}
              </ul>
            )}
          </section>
          {past.length > 0 && (
            <section
              data-testid="past"
              aria-labelledby="past-heading"
              className="rounded-[28px] bg-white p-3 sm:p-4"
            >
              <h2 id="past-heading" className="font-display text-xl font-bold tracking-[-0.03em] px-2 sm:px-3 pt-2 pb-1">
                Past and cancelled <span className="text-forest-400 font-geist text-base font-medium">({past.length})</span>
              </h2>
              <ul className="divide-y divide-sage-100">
                {past.map((appt) => (
                  <PastRow key={appt.appointmentId || appt._id} appt={appt} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <Modal isOpen={!!cancelTarget} onClose={() => setCancelTarget(null)} title="Cancel this appointment?">
        {cancelTarget && (
          <div className="space-y-5">
            <p className="text-forest-600">
              Cancel your appointment with {doctorName(cancelTarget)} on{" "}
              {dayParts(cancelTarget.appointmentDate)?.long || "the booked day"} at {cancelTarget.appointmentTime}?
              The time goes back on the doctor&apos;s calendar.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="flex-1 h-12 rounded-full bg-sage-100 text-sm font-semibold hover:bg-sage-200"
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={confirmCancel}
                disabled={isSubmitting}
                className="flex-1 h-12 rounded-full bg-coral text-white text-sm font-semibold hover:bg-coral-600 disabled:opacity-60"
              >
                {isSubmitting ? "Cancelling…" : "Yes, cancel it"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={!!rescheduleTarget}
        onClose={closeReschedule}
        title={rescheduleTarget ? `Move your visit with ${doctorName(rescheduleTarget)}` : "Reschedule"}
      >
        <form onSubmit={onReschedule} className="space-y-4">
          {rescheduleTarget && (
            <SlotPicker
              loadSlots={(date) => getSlots(rescheduleTarget.doctor?._id, date, rescheduleTarget.appointmentId)}
              value={slot}
              onChange={setSlot}
              refreshKey={slotRefresh}
            />
          )}
          <button
            type="submit"
            disabled={isSubmitting || !slot.time}
            className="w-full h-12 rounded-full bg-coral text-white text-sm font-semibold hover:bg-coral-600 disabled:bg-sage-100 disabled:text-forest-300"
          >
            {isSubmitting ? "Saving…" : "Confirm reschedule"}
          </button>
        </form>
      </Modal>
    </PatientShell>
  );
};

export default MyAppointments;
