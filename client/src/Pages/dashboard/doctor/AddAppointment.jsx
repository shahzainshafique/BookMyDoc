import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useSelector } from "react-redux";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { toast } from "react-toastify";

import Field from "../../../Components/common/Field";
import Modal from "../../../Components/common/Modal";
import SlotPicker from "../../../Components/common/SlotPicker";
import DoctorShell from "../../../Components/dashboard/doctor/workspace/DoctorShell";
import PatientPicker from "../../../Components/dashboard/doctor/workspace/PatientPicker";
import FormAlert from "../../../Components/auth/FormAlert";
import useDocCall from "../../../Hooks/useDocCall";
import { localDayKey } from "../../../Helpers/dates";
import { newAppointmentSchema, walkInSchema } from "../../../Helpers/forms";

const toastOptions = { position: "top-center", autoClose: 1500, hideProgressBar: true };

// A form for a walk-in patient, in a dialog. Calls onAdded with the new patient.
const WalkInDialog = ({ isOpen, onClose, onAdded }) => {
  const { addPatient } = useDocCall();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(walkInSchema),
    defaultValues: { firstname: "", lastname: "", phonenumber: "", email: "" },
  });

  const close = () => {
    reset();
    onClose();
  };

  const onSubmit = async ({ email, ...rest }) => {
    const res = await addPatient(email ? { ...rest, email } : rest);
    if (res?.error) {
      setError("root.server", { message: res.error });
      return;
    }
    toast.success("Patient added.", toastOptions);
    reset();
    onAdded(res);
  };

  const field = (name, label, props = {}) => (
    <Field name={`walkin-${name}`} label={label} regVal={name} register={register} errors={errors} {...props} />
  );

  return (
    <Modal isOpen={isOpen} onClose={close} title="Add a walk-in patient">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <FormAlert message={errors.root?.server?.message} />
        <div className="grid gap-4 sm:grid-cols-2">
          {field("firstname", "First name", { type: "text" })}
          {field("lastname", "Last name", { type: "text" })}
        </div>
        {field("phonenumber", "Phone", { type: "tel", placeholder: "0300 1234567" })}
        {field("email", "Email (optional)", { type: "email" })}
        <button
          type="submit"
          disabled={isSubmitting}
          className="h-12 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-800 disabled:opacity-60"
        >
          {isSubmitting ? "Adding…" : "Add patient"}
        </button>
      </form>
    </Modal>
  );
};

WalkInDialog.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onAdded: PropTypes.func.isRequired,
};

const AddAppointment = () => {
  const doctorId = useSelector((state) => state.auth.doctorId);
  const { getSlots, createAppointment, getPatients } = useDocCall();
  const [patients, setPatients] = useState([]);
  const [patient, setPatient] = useState(null);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [slot, setSlot] = useState({ date: localDayKey(), time: "" });
  const [slotRefresh, setSlotRefresh] = useState(0);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(newAppointmentSchema),
    defaultValues: { patientId: "", appointmentLocation: "Clinic" },
  });

  useEffect(() => {
    let cancelled = false;
    getPatients(doctorId).then((list) => {
      if (!cancelled) setPatients(list);
    });
    return () => {
      cancelled = true;
    };
  }, [doctorId, getPatients]);

  const pickPatient = (p) => {
    setPatient(p);
    setValue("patientId", p?._id || "", { shouldValidate: !!p });
  };

  const onSubmit = async ({ patientId, appointmentLocation }) => {
    if (!slot.time) {
      setError("root.server", { message: "Pick a time for the visit." });
      return;
    }
    const res = await createAppointment({
      doctorId,
      patientId,
      appointmentDate: slot.date,
      appointmentTime: slot.time,
      appointmentLocation,
    });
    if (res?.error) {
      setError("root.server", { message: res.error });
      setSlot((s) => ({ ...s, time: "" }));
      setSlotRefresh((n) => n + 1);
      return;
    }
    toast.success(`Booked ${patient.firstname} ${patient.lastname} at ${slot.time}.`, toastOptions);
    clearErrors();
    pickPatient(null);
    setSlot((s) => ({ ...s, time: "" }));
    setSlotRefresh((n) => n + 1);
  };

  return (
    <DoctorShell>
      <header>
        <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">New appointment</h1>
        <p className="mt-2 text-[15px] text-forest-600">Book a visit for one of your patients, or for someone who just walked in.</p>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start">
        <section className="rounded-[28px] bg-white p-5 sm:p-6 flex flex-col gap-4" aria-label="Who and where">
          <FormAlert message={errors.root?.server?.message} />
          <input type="hidden" {...register("patientId")} />
          <PatientPicker
            patients={patients}
            value={patient}
            onChange={pickPatient}
            error={errors.patientId?.message}
            onAddNew={() => setWalkInOpen(true)}
          />
          <Field
            name="appointmentLocation"
            label="Where"
            type="text"
            placeholder="e.g. Clinic, room 2"
            regVal="appointmentLocation"
            register={register}
            errors={errors}
          />
        </section>
        <section className="rounded-[28px] bg-white p-5 sm:p-6 flex flex-col gap-5" aria-label="When">
          <SlotPicker loadSlots={(date) => getSlots(date)} value={slot} onChange={setSlot} refreshKey={slotRefresh} />
          <button
            type="submit"
            disabled={isSubmitting}
            className="h-12 rounded-full bg-coral text-white text-sm font-semibold hover:bg-coral-600 disabled:opacity-60"
          >
            {isSubmitting ? "Booking…" : slot.time ? `Book for ${slot.time}` : "Book appointment"}
          </button>
        </section>
      </form>

      <WalkInDialog
        isOpen={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        onAdded={(p) => {
          setPatients((list) => [p, ...list]);
          pickPatient(p);
          setWalkInOpen(false);
        }}
      />
    </DoctorShell>
  );
};

export default AddAppointment;
