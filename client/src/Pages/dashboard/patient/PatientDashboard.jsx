import JoinVisitLink from "../../../Components/video/JoinVisitLink";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { Bounce, toast } from "react-toastify";
import { RxMagnifyingGlass } from "react-icons/rx";

import Field from "../../../Components/common/Field";
import Modal from "../../../Components/common/Modal";
import SlotPicker from "../../../Components/common/SlotPicker";
import PatientShell from "../../../Components/dashboard/patient/workspace/PatientShell";
import DoctorPhoto from "../../../Components/dashboard/patient/workspace/DoctorPhoto";
import usePatientCall from "../../../Hooks/usePatientCall";
import { localDayKey } from "../../../Helpers/dates";
import { compactHours, hoursOrDefault } from "../../../Helpers/hours";
import { greeting, splitVisits, specialtiesOf, visitDayKey } from "../../../Helpers/visits";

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

const bookingSchema = yup.object().shape({
  appointmentLocation: yup.string().required("Appointment location is required"),
});

const nowHHMM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

const visitDay = (visit) => {
  const key = visitDayKey(visit.appointmentDate);
  if (!key) return "";
  if (key === localDayKey()) return "Today";
  return new Date(`${key}T00:00:00Z`).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
};

const doctorName = (doctor) => `Dr. ${doctor.firstname} ${doctor.lastname}`;

const PatientDashboard = () => {
  const { getDoctors, getSlots, bookAppointment, getMyAppointments } = usePatientCall();
  const patientName = useSelector((state) => state.auth.patientName);

  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState("");
  const [params] = useSearchParams();
  const [specialty, setSpecialty] = useState(params.get("specialty") || "");
  const [loading, setLoading] = useState(true);
  const [nextVisit, setNextVisit] = useState(undefined);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [slot, setSlot] = useState({ date: "", time: "" });
  const [slotRefresh, setSlotRefresh] = useState(0);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(bookingSchema),
    defaultValues: { appointmentLocation: "Clinic" },
  });

  const loadDoctors = useCallback(
    async (searchTerm = "") => {
      setLoading(true);
      const data = await getDoctors(searchTerm);
      setDoctors(Array.isArray(data) ? data : []);
      setLoading(false);
    },
    // getDoctors is recreated each render; we intentionally call it here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const loadNextVisit = useCallback(
    async () => {
      const data = await getMyAppointments();
      if (data?.error !== undefined) {
        setNextVisit(null);
        return;
      }
      const { upcoming } = splitVisits(data?.appointments || [], localDayKey(), nowHHMM());
      setNextVisit(upcoming[0] || null);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    loadDoctors();
    loadNextVisit();
  }, [loadDoctors, loadNextVisit]);

  const handleSearch = (e) => {
    e.preventDefault();
    setSpecialty("");
    loadDoctors(search.trim());
  };

  const openBooking = (doctor) => {
    setSelectedDoctor(doctor);
    setSlot({ date: localDayKey(), time: "" });
    reset();
  };

  const closeBooking = () => {
    setSelectedDoctor(null);
    setSlot({ date: "", time: "" });
    reset();
  };

  const onBook = async (formData) => {
    if (!slot.time) {
      toast.error("Pick a time first.", toastOptions);
      return;
    }
    const res = await bookAppointment({
      doctorId: selectedDoctor._id,
      appointmentDate: slot.date,
      appointmentTime: slot.time,
      appointmentLocation: formData.appointmentLocation,
    });
    if (res?.error) {
      toast.error(res.error, toastOptions);
      setSlot((s) => ({ ...s, time: "" }));
      setSlotRefresh((n) => n + 1);
      return;
    }
    toast.success("Appointment booked!", toastOptions);
    closeBooking();
    loadNextVisit();
  };

  const specialties = specialtiesOf(doctors);
  const shown = specialty ? doctors.filter((d) => d.specialization === specialty) : doctors;
  const firstName = (patientName || "").split(" ")[0];

  return (
    <PatientShell>
      <header>
        <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">
          {greeting(new Date().getHours())}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-2 text-[15px] text-forest-600">Find a doctor and pick a time that suits you.</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
        <section
          className="rounded-[28px] bg-coral text-white p-6 min-h-[200px] flex flex-col justify-between gap-4"
          aria-label="Your next visit"
          data-testid="next-visit"
        >
          <span className="text-sm text-white/85">Your next visit</span>
          {nextVisit === undefined ? (
            <span className="font-display text-2xl font-bold">…</span>
          ) : nextVisit ? (
            <div>
              <div className="font-display text-[28px] font-bold tracking-[-0.03em] leading-tight">
                {nextVisit.doctor ? doctorName(nextVisit.doctor) : "Your doctor"}
              </div>
              <div className="mt-1 text-[15px] text-white/90">
                {visitDay(nextVisit)} at {nextVisit.appointmentTime}
              </div>
            </div>
          ) : (
            <div>
              <div className="font-display text-[28px] font-bold tracking-[-0.03em] leading-tight">
                Nothing booked yet
              </div>
              <div className="mt-1 text-[15px] text-white/90">Pick a doctor below to book a visit.</div>
            </div>
          )}
          {nextVisit && <JoinVisitLink appt={nextVisit} role="patient" tone="white" />}
          {nextVisit && (
            <Link
              to="/patient/appointments"
              className="self-start text-sm font-semibold underline underline-offset-4 decoration-white/60 hover:decoration-white"
            >
              See all visits
            </Link>
          )}
        </section>

        <section className="rounded-[28px] bg-white p-5 sm:p-6 flex flex-col gap-5" aria-label="Search doctors">
          <form onSubmit={handleSearch} className="flex gap-2" role="search">
            <label className="relative flex-1">
              <span className="sr-only">Search doctors</span>
              <RxMagnifyingGlass
                aria-hidden="true"
                className="absolute left-4 top-1/2 -translate-y-1/2 text-forest-400 text-lg"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or specialty"
                className="w-full h-12 pl-11 pr-4 rounded-full bg-sage-50 ring-1 ring-inset ring-sage-300 text-[15px] placeholder:text-forest-300 focus:outline-none focus:ring-2 focus:ring-forest"
              />
            </label>
            <button
              type="submit"
              className="h-12 px-6 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-800"
            >
              Search
            </button>
          </form>
          <p className="-mt-2 text-[14px] text-forest-600">
            Not sure who to see?{" "}
            <Link to="/patient/symptoms" className="font-semibold text-forest underline underline-offset-4 hover:text-coral-600">
              Check your symptoms
            </Link>
          </p>
          {specialties.length > 1 && (
            <div>
              <p id="specialties-label" className="text-[13px] text-forest-400 mb-2">Specialties</p>
              <div role="group" aria-labelledby="specialties-label" className="flex flex-wrap gap-2">
                {["", ...specialties].map((s) => (
                  <button
                    key={s || "all"}
                    type="button"
                    aria-pressed={specialty === s}
                    onClick={() => setSpecialty(s)}
                    className={`h-9 px-4 rounded-full text-[13.5px] font-medium transition-colors ${
                      specialty === s
                        ? "bg-forest text-white"
                        : "bg-sage-100 text-forest-600 hover:bg-sage-200"
                    }`}
                  >
                    {s || "All"}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <section aria-label="Doctors" aria-busy={loading}>
        <div className="flex items-baseline justify-between mb-3 px-1">
          <h2 className="font-display text-xl font-bold tracking-[-0.03em]">Doctors</h2>
          {!loading && <span className="text-sm text-forest-400">{shown.length} available</span>}
        </div>
        {loading ? (
          <p className="rounded-[28px] bg-white p-6 text-forest-400">Loading doctors…</p>
        ) : shown.length === 0 ? (
          <div className="rounded-[28px] bg-white p-6">
            <p className="font-semibold">No doctors match “{search.trim() || specialty}”.</p>
            <p className="text-forest-400 mt-1">Try a different name or specialty.</p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((doctor) => (
              <li key={doctor._id}>
                <div className="h-full rounded-[28px] bg-white p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-4">
                    <DoctorPhoto doctor={doctor} />
                    <div className="min-w-0">
                      <h3 className="font-display text-xl font-bold tracking-[-0.02em] leading-tight truncate">
                        {doctorName(doctor)}
                      </h3>
                      <p className="text-[14.5px] text-forest-600 mt-0.5">
                        {doctor.specialization || "General practice"}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-sage-50 px-4 py-3 text-[13.5px]">
                    <span className="text-forest-400">Hours </span>
                    <span className="font-medium">{compactHours(hoursOrDefault(doctor.availableSlots))}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openBooking(doctor)}
                    className="mt-auto h-11 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
                  >
                    Book appointment
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        isOpen={!!selectedDoctor}
        onClose={closeBooking}
        title={selectedDoctor ? `Book with ${doctorName(selectedDoctor)}` : "Book appointment"}
      >
        <form onSubmit={handleSubmit(onBook)} className="space-y-4">
          {selectedDoctor && (
            <SlotPicker
              loadSlots={(date) => getSlots(selectedDoctor._id, date)}
              value={slot}
              onChange={setSlot}
              refreshKey={slotRefresh}
            />
          )}
          <Field
            label="Location"
            type="text"
            placeholder="e.g. City Clinic"
            regVal="appointmentLocation"
            register={register}
            errors={errors}
          />
          <button
            type="submit"
            disabled={isSubmitting || !slot.time}
            className="w-full h-12 rounded-full bg-coral text-white text-sm font-semibold hover:bg-coral-600 disabled:bg-sage-100 disabled:text-forest-300"
          >
            {isSubmitting ? "Booking…" : "Confirm booking"}
          </button>
        </form>
      </Modal>
    </PatientShell>
  );
};

export default PatientDashboard;
