const mongoose = require("mongoose");
const Doctor = require("../models/Doctors.model");
const Patient = require("../models/Patients.model");
const { deleteFilesByOwner } = require("../config/fileStore");
const { buildDemoData, DEMO_DOCTOR_EMAIL, DEMO_PATIENT_EMAIL } = require("./demoData");

// Replaces all demo accounts with fresh ones dated around `now`. Accounts
// that aren't demo accounts are never deleted; only their appointments with
// a deleted demo account are removed, so nothing points at a missing record.
const resetDemo = async ({ now = new Date() } = {}) => {
  const data = buildDemoData(now);
  let oldDoctorIds = [];
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const [oldDoctors, oldPatients] = await Promise.all([
        Doctor.find({ isDemo: true }, "_id").session(session),
        Patient.find({ isDemo: true }, "_id").session(session),
      ]);
      const doctorIds = oldDoctors.map((d) => d._id);
      oldDoctorIds = doctorIds;
      const patientIds = oldPatients.map((p) => p._id);

      await Doctor.deleteMany({ isDemo: true }, { session });
      await Patient.deleteMany({ isDemo: true }, { session });
      if (doctorIds.length) {
        await Patient.updateMany(
          { "appointments.doctor": { $in: doctorIds } },
          { $pull: { appointments: { doctor: { $in: doctorIds } } } },
          { session }
        );
      }
      if (patientIds.length) {
        await Doctor.updateMany(
          { "appointments.patient": { $in: patientIds } },
          { $pull: { appointments: { patient: { $in: patientIds } } } },
          { session }
        );
      }

      await Doctor.create(data.doctors, { session, ordered: true });
      await Patient.create(data.patients, { session, ordered: true });
    });
  } finally {
    await session.endSession();
  }
  // GridFS deletes can't join the transaction; a leftover file is harmless.
  await deleteFilesByOwner(oldDoctorIds);

  return {
    doctors: data.doctors.length,
    patients: data.patients.length,
    appointments: data.doctors.reduce((n, d) => n + d.appointments.length, 0),
  };
};

module.exports = { resetDemo, DEMO_DOCTOR_EMAIL, DEMO_PATIENT_EMAIL };
