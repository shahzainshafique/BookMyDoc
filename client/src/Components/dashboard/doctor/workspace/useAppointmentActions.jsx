import { useCallback, useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import useDocCall from "../../../../Hooks/useDocCall";
import Modal from "../../../common/Modal";
import SlotPicker from "../../../common/SlotPicker";
import { localDayKey } from "../../../../Helpers/dates";
import { dayKeyOf } from "../../../../Helpers/week";
import { patientName } from "./format";

const primaryBtn =
  "h-11 px-5 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-800 disabled:opacity-50";
const dangerBtn =
  "h-11 px-5 rounded-full bg-coral text-white text-sm font-semibold hover:bg-coral-600 disabled:opacity-50";

// Cancel (after a confirm) and reschedule for the doctor's appointments.
// Render `dialogs` once; call onChanged after any successful change.
const useAppointmentActions = (onChanged) => {
  const { getSlots, cancelAppointment, rescheduleAppointment } = useDocCall();
  const doctorId = useSelector((state) => state.auth.doctorId);
  const [toCancel, setToCancel] = useState(null);
  const [toMove, setToMove] = useState(null);
  const [slot, setSlot] = useState({ date: "", time: "" });
  const [slotRefresh, setSlotRefresh] = useState(0);
  const [busy, setBusy] = useState(false);

  const requestCancel = useCallback((appointment) => setToCancel(appointment), []);
  const openReschedule = useCallback((appointment) => {
    const day = dayKeyOf(appointment.appointmentDate);
    setSlot({ date: day < localDayKey() ? localDayKey() : day, time: "" });
    setToMove(appointment);
  }, []);
  const closeCancel = useCallback(() => setToCancel(null), []);
  const closeMove = useCallback(() => setToMove(null), []);

  const confirmCancel = async () => {
    setBusy(true);
    const res = await cancelAppointment({
      appointmentId: toCancel.appointmentId,
      patientId: toCancel.patient?._id,
      doctorId,
      appointmentDate: toCancel.appointmentDate,
      appointmentTime: toCancel.appointmentTime,
    });
    setBusy(false);
    if (!res) {
      toast.error("Couldn't cancel the appointment. Try again.", { position: "top-center" });
      return;
    }
    toast.success("Appointment cancelled.", { position: "top-center", autoClose: 1500 });
    setToCancel(null);
    onChanged?.();
  };

  const confirmMove = async () => {
    if (!slot.time) return;
    setBusy(true);
    const res = await rescheduleAppointment({
      appointmentId: toMove.appointmentId,
      patientId: toMove.patient?._id,
      doctorId,
      oldAppointmentDate: toMove.appointmentDate,
      oldAppointmentTime: toMove.appointmentTime,
      newAppointmentDate: slot.date,
      newAppointmentTime: slot.time,
    });
    setBusy(false);
    if (res?.error) {
      toast.error(res.error, { position: "top-center" });
      setSlot((s) => ({ ...s, time: "" }));
      setSlotRefresh((n) => n + 1);
      return;
    }
    toast.success("Appointment rescheduled.", { position: "top-center", autoClose: 1500 });
    setToMove(null);
    onChanged?.();
  };

  const dialogs = (
    <>
      <Modal isOpen={!!toCancel} onClose={closeCancel} title="Cancel this appointment?">
        {toCancel && (
          <p className="text-forest-600">
            {patientName(toCancel)} at {toCancel.appointmentTime} will be told it&apos;s cancelled.
          </p>
        )}
        <button type="button" onClick={confirmCancel} disabled={busy} className={`${dangerBtn} mt-5`}>
          Yes, cancel it
        </button>
      </Modal>
      <Modal isOpen={!!toMove} onClose={closeMove} title="Reschedule appointment">
        {toMove && (
          <div className="space-y-4">
            <p className="text-forest-600">
              Pick a new time for {patientName(toMove)}.
            </p>
            <SlotPicker
              loadSlots={(date) => getSlots(date, toMove.appointmentId)}
              value={slot}
              onChange={setSlot}
              refreshKey={slotRefresh}
            />
            <button
              type="button"
              onClick={confirmMove}
              disabled={!slot.time || busy}
              className={primaryBtn}
            >
              Reschedule
            </button>
          </div>
        )}
      </Modal>
    </>
  );

  return { requestCancel, openReschedule, dialogs };
};

export default useAppointmentActions;
