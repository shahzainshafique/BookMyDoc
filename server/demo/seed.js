const mongoose = require("mongoose");
const Doctor = require("../models/Doctors.model");
const Patient = require("../models/Patients.model");
const LabReport = require("../models/LabReport.model");
const VisitNote = require("../models/VisitNote.model");
const Message = require("../models/Message.model");
const { DEMO_THREADS } = require("./demoMessages");
const { DEMO_TRANSCRIPT, DEMO_NOTES } = require("./demoVisitNote");
const { saveFile, deleteFilesByOwner } = require("../config/fileStore");
const { buildLabPdf } = require("./samplePdf");
const { DEMO_REPORTS } = require("./demoReports");
const { buildDemoData, DEMO_DOCTOR_EMAIL, DEMO_PATIENT_EMAIL } = require("./demoData");

// Replaces all demo accounts with fresh ones dated around `now`. Accounts
// that aren't demo accounts are never deleted; only their appointments with
// a deleted demo account are removed, so nothing points at a missing record.
const DAY_MS = 24 * 60 * 60 * 1000;
const formatDay = (d) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// Creates the demo lab reports, each with its PDF, ready to read.
const seedReports = async (data, now) => {
  const [demoDoctor] = data.doctors;
  for (const [report, patientIndex, uploadedBy, daysAgo] of DEMO_REPORTS) {
    const patient = data.patients[patientIndex];
    const createdAt = new Date(now.getTime() - daysAgo * DAY_MS);
    const pdf = buildLabPdf({
      lab: report.lab,
      title: report.title,
      patientName: `${patient.firstname} ${patient.lastname}`,
      date: formatDay(createdAt),
      rows: report.values,
    });
    const filename = `${report.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`;
    const fileId = await saveFile(pdf, { filename, contentType: "application/pdf", ownerId: patient._id });
    await LabReport.create({
      patient: patient._id,
      uploadedBy,
      uploaderId: uploadedBy === "doctor" ? demoDoctor._id : patient._id,
      fileId,
      filename,
      contentType: "application/pdf",
      size: pdf.length,
      status: "ready",
      summary: {
        isLabReport: true,
        title: report.title,
        patientSummary: report.patientSummary,
        clinicalSummary: report.clinicalSummary,
        values: report.values,
      },
      isDemo: true,
      createdAt,
      updatedAt: createdAt,
    });
  }
};

// Notes for the demo patient's most recent past visit with the demo doctor.
const seedVisitNote = async (data) => {
  const [demoDoctor] = data.doctors;
  const [demoPatient] = data.patients;
  const visit = demoDoctor.appointments
    .filter((a) => String(a.patient) === String(demoPatient._id) && a.appointmentStatus === "completed")
    .sort((a, b) => new Date(b.appointmentDate) - new Date(a.appointmentDate))[0];
  if (!visit) return;
  const start = new Date(visit.appointmentDate);
  start.setUTCHours(10, 0, 0, 0);
  const transcript = DEMO_TRANSCRIPT.map(([speaker, text], i) => ({ speaker, text, at: new Date(start.getTime() + i * 25000) }));
  await VisitNote.create({
    appointmentId: visit.appointmentId,
    doctor: demoDoctor._id,
    patient: demoPatient._id,
    requestedAt: start,
    consentedAt: start,
    stoppedAt: new Date(start.getTime() + 8 * 60000),
    transcript,
    transcriptLength: transcript.reduce((n, t) => n + t.text.length, 0),
    notes: DEMO_NOTES,
    draftedBy: "ai",
    status: "shared",
    sharedAt: new Date(start.getTime() + 20 * 60000),
    isDemo: true,
  });
};

// A few chat threads with the demo doctor, with unread messages on both sides.
const seedMessages = async (data, now) => {
  const [demoDoctor] = data.doctors;
  const rows = [];
  for (const [patientIndex, lines] of DEMO_THREADS) {
    const patient = data.patients[patientIndex];
    for (const [from, text, minutesAgo, read] of lines) {
      const createdAt = new Date(now.getTime() - minutesAgo * 60000);
      rows.push({
        doctor: demoDoctor._id,
        patient: patient._id,
        from,
        text,
        createdAt,
        readAt: read ? new Date(createdAt.getTime() + 5 * 60000) : null,
        isDemo: true,
      });
    }
  }
  await Message.insertMany(rows);
};

const resetDemo = async ({ now = new Date() } = {}) => {
  const data = buildDemoData(now);
  let oldDoctorIds = [];
  let oldPatientIds = [];
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      // One operation at a time: a transaction can't run two at once.
      const oldDoctors = await Doctor.find({ isDemo: true }, "_id").session(session);
      const oldPatients = await Patient.find({ isDemo: true }, "_id").session(session);
      const doctorIds = oldDoctors.map((d) => d._id);
      oldDoctorIds = doctorIds;
      const patientIds = oldPatients.map((p) => p._id);
      oldPatientIds = patientIds;
      await LabReport.deleteMany(
        { $or: [{ isDemo: true }, { patient: { $in: patientIds } }] },
        { session }
      );

      await VisitNote.deleteMany(
        { $or: [{ isDemo: true }, { doctor: { $in: doctorIds } }, { patient: { $in: patientIds } }] },
        { session }
      );

      await Message.deleteMany(
        { $or: [{ isDemo: true }, { doctor: { $in: doctorIds } }, { patient: { $in: patientIds } }] },
        { session }
      );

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
  await deleteFilesByOwner([...oldDoctorIds, ...oldPatientIds]);
  await seedReports(data, now);
  await seedVisitNote(data);
  await seedMessages(data, now);

  return {
    doctors: data.doctors.length,
    patients: data.patients.length,
    appointments: data.doctors.reduce((n, d) => n + d.appointments.length, 0),
  };
};

module.exports = { resetDemo, DEMO_DOCTOR_EMAIL, DEMO_PATIENT_EMAIL };
