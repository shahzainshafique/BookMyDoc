const Patient = require("../models/Patients.model");
const Doctor = require("../models/Doctors.model");

const DAY_MS = 24 * 60 * 60 * 1000;

const fullName = (p) => [p?.firstname, p?.lastname].filter(Boolean).join(" ");

// The appointment with this id, if it belongs to the signed-in doctor or
// patient, with both people's ids and names.
const findVisit = async (user, appointmentId) => {
  if (typeof appointmentId !== "string" || appointmentId.length > 100) return null;
  if (user.role === "patient") {
    const patient = await Patient.findOne(
      { _id: user.id, "appointments.appointmentId": appointmentId },
      { firstname: 1, lastname: 1, "appointments.$": 1 }
    ).populate("appointments.doctor", "firstname lastname");
    if (!patient) return null;
    const appt = patient.appointments[0];
    const doctorName = appt.doctor ? `Dr. ${fullName(appt.doctor)}` : "Your doctor";
    return {
      appt,
      doctorId: appt.doctor?._id,
      patientId: patient._id,
      name: fullName(patient),
      otherName: doctorName,
      doctorName,
      patientName: fullName(patient),
    };
  }
  if (user.role !== "doctor") return null;
  const doctor = await Doctor.findOne(
    { _id: user.id, "appointments.appointmentId": appointmentId },
    { firstname: 1, lastname: 1, "appointments.$": 1 }
  ).populate("appointments.patient", "firstname lastname");
  if (!doctor) return null;
  const appt = doctor.appointments[0];
  const patientName = fullName(appt.patient) || "Your patient";
  return {
    appt,
    doctorId: doctor._id,
    patientId: appt.patient?._id,
    name: `Dr. ${fullName(doctor)}`,
    otherName: patientName,
    doctorName: `Dr. ${fullName(doctor)}`,
    patientName,
  };
};

// Whether an appointment is booked for today: within a day of the server's
// UTC date, so every time zone is covered.
const isToday = (appt, now = new Date()) => {
  const day = new Date(appt.appointmentDate).getTime();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.abs(day - today) <= DAY_MS;
};

const isOpen = (appt) => !["cancelled", "completed"].includes(appt.appointmentStatus);

module.exports = { findVisit, isToday, isOpen };
