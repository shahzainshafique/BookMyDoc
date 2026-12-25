const mongoose = require("mongoose");
const Doctor = require("../models/Doctors.model");
const { checkBookable } = require("./schedule");

// Loads the doctor and checks the slot. Returns null when it can be booked,
// otherwise { status, error } to send back.
const slotProblem = async (doctorId, dayKey, time, { ignoreAppointmentId } = {}) => {
  if (!mongoose.Types.ObjectId.isValid(doctorId)) {
    return { status: 400, error: "Invalid doctor ID" };
  }
  const doctor = await Doctor.findById(doctorId, "availableSlots appointments");
  if (!doctor) return { status: 404, error: "Doctor not found" };
  const error = checkBookable(doctor, dayKey, time, { ignoreAppointmentId });
  return error ? { status: 400, error } : null;
};

module.exports = { slotProblem };
