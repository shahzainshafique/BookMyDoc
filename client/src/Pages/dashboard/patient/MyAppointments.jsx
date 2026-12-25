import { useEffect, useState, useCallback } from "react";
import { Bounce, toast } from "react-toastify";
import PropTypes from "prop-types";

import SlotPicker from "../../../Components/common/SlotPicker";
import Modal from "../../../Components/common/Modal";
import PatHeader from "../../../Components/dashboard/patient/common/PatHeader";
import PatSidebar from "../../../Components/dashboard/patient/common/PatSidebar";
import usePatientCall from "../../../Hooks/usePatientCall";
import { localDayKey } from "../../../Helpers/dates";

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

// Stored dates are UTC midnight of the calendar day.
const dayKeyOf = (date) => new Date(date).toISOString().slice(0, 10);

const statusStyles = {
  pending: "bg-yellow-100 text-yellow-700",
  cancelled: "bg-red-100 text-red-700",
  completed: "bg-green-100 text-green-700",
  rescheduled: "bg-blue-100 text-blue-700",
};

// Shown in UTC so the calendar day never shifts with the visitor's time zone.
const formatDate = (date) =>
  date
    ? new Date(date).toLocaleDateString(undefined, {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      })
    : "—";

const doctorName = (appt) =>
  appt.doctor ? `Dr. ${appt.doctor.firstname} ${appt.doctor.lastname}` : "your doctor";

const isOpen = (status) => status !== "cancelled" && status !== "completed";

const sortKey = (appt) => `${dayKeyOf(appt.appointmentDate)} ${appt.appointmentTime || ""}`;

const AppointmentCard = ({ appt, onReschedule, onCancel }) => (
  <div
    className="bg-white rounded-2xl shadow-sm p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
    data-testid="appointment"
  >
    <div className="space-y-1">
      <h3 className="font-semibold text-lg">{doctorName(appt)}</h3>
      <p className="text-sm text-blue-600">
        {appt.doctor?.specialization || "General Practitioner"}
      </p>
      <p className="text-sm text-gray-600">
        {formatDate(appt.appointmentDate)} at {appt.appointmentTime || "—"} ·{" "}
        {appt.appointmentLocation}
      </p>
    </div>
    <div className="flex items-center gap-3">
      <span
        className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${
          statusStyles[appt.appointmentStatus] || "bg-gray-100 text-gray-700"
        }`}
      >
        {appt.appointmentStatus}
      </span>
      {onReschedule && (
        <button
          onClick={() => onReschedule(appt)}
          className="text-sm px-3 py-1.5 rounded-lg border border-blue-500 text-blue-500 hover:bg-blue-50 transition"
        >
          Reschedule
        </button>
      )}
      {onCancel && (
        <button
          onClick={() => onCancel(appt)}
          className="text-sm px-3 py-1.5 rounded-lg border border-red-500 text-red-500 hover:bg-red-50 transition"
        >
          Cancel
        </button>
      )}
    </div>
  </div>
);

AppointmentCard.propTypes = {
  appt: PropTypes.shape({
    doctor: PropTypes.shape({
      firstname: PropTypes.string,
      lastname: PropTypes.string,
      specialization: PropTypes.string,
    }),
    appointmentDate: PropTypes.string,
    appointmentTime: PropTypes.string,
    appointmentLocation: PropTypes.string,
    appointmentStatus: PropTypes.string,
  }).isRequired,
  onReschedule: PropTypes.func,
  onCancel: PropTypes.func,
};

const MyAppointments = () => {
  const { getMyAppointments, getSlots, cancelAppointment, rescheduleAppointment } =
    usePatientCall();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [slot, setSlot] = useState({ date: "", time: "" });
  const [slotRefresh, setSlotRefresh] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    const data = await getMyAppointments();
    setLoadFailed(!data || data.error !== undefined);
    setAppointments(data?.appointments || []);
    setLoading(false);
    // getMyAppointments is recreated each render; load once and after changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const today = localDayKey();
  const upcoming = appointments
    .filter((a) => isOpen(a.appointmentStatus) && dayKeyOf(a.appointmentDate) >= today)
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  const past = appointments
    .filter((a) => !upcoming.includes(a))
    .sort((a, b) => sortKey(b).localeCompare(sortKey(a)));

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
    if (res?.error) {
      toast.error(res.error, toastOptions);
    } else {
      toast.success("Appointment cancelled.", toastOptions);
    }
    loadAppointments();
  };

  const openReschedule = (appointment) => {
    setRescheduleTarget(appointment);
    setSlot({ date: dayKeyOf(appointment.appointmentDate), time: "" });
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

  return (
    <>
      <PatHeader />
      <div className="min-h-screen flex">
        <PatSidebar />
        <section className="flex flex-col bg-gray-100 rounded-3xl m-5 p-6 space-y-6 flex-1">
          <div>
            <h1 className="text-2xl font-semibold">My Appointments</h1>
            <p className="text-gray-500">
              View, reschedule, or cancel your upcoming appointments.
            </p>
          </div>

          {loading ? (
            <p className="text-gray-500">Loading appointments...</p>
          ) : loadFailed ? (
            <div className="bg-white rounded-2xl p-5 text-gray-700">
              Couldn&apos;t load your appointments.{" "}
              <button onClick={loadAppointments} className="text-blue-600 underline">
                Try again
              </button>
            </div>
          ) : appointments.length === 0 ? (
            <p className="text-gray-500">
              You have no appointments yet. Book one from “Find a Doctor”.
            </p>
          ) : (
            <>
              <div className="space-y-4" data-testid="upcoming">
                <h2 className="text-lg font-semibold">Upcoming ({upcoming.length})</h2>
                {upcoming.length === 0 ? (
                  <p className="text-gray-500">
                    Nothing coming up. Book one from “Find a Doctor”.
                  </p>
                ) : (
                  upcoming.map((appt) => (
                    <AppointmentCard
                      key={appt.appointmentId || appt._id}
                      appt={appt}
                      onReschedule={openReschedule}
                      onCancel={setCancelTarget}
                    />
                  ))
                )}
              </div>
              {past.length > 0 && (
                <div className="space-y-4" data-testid="past">
                  <h2 className="text-lg font-semibold">Past and cancelled ({past.length})</h2>
                  {past.map((appt) => (
                    <AppointmentCard key={appt.appointmentId || appt._id} appt={appt} />
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <Modal isOpen={!!cancelTarget} onClose={() => setCancelTarget(null)} title="Cancel Appointment">
        {cancelTarget && (
          <div className="space-y-4">
            <p className="text-gray-700">
              Cancel your appointment with {doctorName(cancelTarget)} on{" "}
              {formatDate(cancelTarget.appointmentDate)} at {cancelTarget.appointmentTime}?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setCancelTarget(null)}
                className="flex-1 border border-gray-300 py-2 px-4 rounded-md hover:bg-gray-50 transition"
              >
                Keep it
              </button>
              <button
                onClick={confirmCancel}
                disabled={isSubmitting}
                className="flex-1 bg-red-500 text-white py-2 px-4 rounded-md hover:bg-red-600 transition disabled:opacity-60"
              >
                {isSubmitting ? "Cancelling..." : "Yes, cancel it"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={!!rescheduleTarget}
        onClose={closeReschedule}
        title="Reschedule Appointment"
      >
        <form onSubmit={onReschedule} className="space-y-4">
          {rescheduleTarget && (
            <SlotPicker
              loadSlots={(date) =>
                getSlots(rescheduleTarget.doctor?._id, date, rescheduleTarget.appointmentId)
              }
              value={slot}
              onChange={setSlot}
              refreshKey={slotRefresh}
            />
          )}
          <button
            type="submit"
            disabled={isSubmitting || !slot.time}
            className="w-full bg-blue-500 text-white py-2 px-4 rounded-md hover:bg-blue-600 transition disabled:opacity-60"
          >
            {isSubmitting ? "Saving..." : "Confirm Reschedule"}
          </button>
        </form>
      </Modal>
    </>
  );
};

export default MyAppointments;
