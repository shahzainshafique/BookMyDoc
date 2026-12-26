const mongoose = require("mongoose");
const Patient = require("../models/Patients.model");
const Doctor = require("../models/Doctors.model");
const LabReport = require("../models/LabReport.model");
const VisitNote = require("../models/VisitNote.model");

const DOCTOR_FIELDS = "firstname lastname specialization";
const OUT_OF_RANGE = ["low", "high", "abnormal"];

const dayKey = (date) => {
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
};

const visitEvent = (a, notes = null) => ({
  type: "visit",
  id: a.appointmentId,
  date: a.appointmentDate,
  time: a.appointmentTime,
  location: a.appointmentLocation,
  status: a.appointmentStatus,
  doctor: a.doctor && a.doctor._id
    ? {
        _id: String(a.doctor._id),
        firstname: a.doctor.firstname,
        lastname: a.doctor.lastname,
        specialization: a.doctor.specialization,
      }
    : null,
  // "shared" or "draft" when the visit has notes the viewer may open.
  notes,
  sortKey: `${dayKey(a.appointmentDate)}T${a.appointmentTime || "00:00"}`,
});

const reportEvent = (r) => {
  const values = (r.status === "ready" && r.summary?.values) || [];
  return {
    type: "report",
    id: String(r._id),
    date: r.createdAt,
    status: r.status,
    title: (r.status === "ready" && r.summary?.title) || r.filename.replace(/\.[^.]+$/, ""),
    outOfRange: values.filter((v) => OUT_OF_RANGE.includes(v.flag)).length,
    total: values.length,
    uploadedBy: r.uploadedBy,
    sortKey: new Date(r.createdAt).toISOString().slice(0, 16),
  };
};

// One patient's appointments and lab reports, newest first. A patient sees
// their own record; a doctor sees one of their patients, with only the
// visits that were with them.
exports.getTimeline = async (req, res) => {
  try {
    let patientId = req.user.id;
    if (req.user.role === "doctor") {
      patientId = req.query.patientId;
      if (!patientId) return res.status(400).send({ error: "Choose a patient." });
      const known =
        mongoose.Types.ObjectId.isValid(patientId) &&
        (await Doctor.exists({ _id: req.user.id, "appointments.patient": patientId }));
      if (!known) return res.status(404).send({ error: "Patient not found" });
    }

    const patient = await Patient.findById(patientId, "firstname lastname appointments")
      .populate({ path: "appointments.doctor", select: DOCTOR_FIELDS })
      .lean();
    if (!patient) return res.status(404).send({ error: "Patient not found" });

    const visits = (patient.appointments || []).filter(
      (a) => req.user.role !== "doctor" || String(a.doctor?._id || a.doctor) === req.user.id
    );
    const reports = await LabReport.find({ patient: patientId }, "-summary.patientSummary -summary.clinicalSummary")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const noteFilter = { appointmentId: { $in: visits.map((a) => a.appointmentId) }, notes: { $ne: null } };
    if (req.user.role === "patient") noteFilter.status = "shared";
    const notes = await VisitNote.find(noteFilter, "appointmentId status").lean();
    const noteStatus = new Map(notes.map((n) => [n.appointmentId, n.status]));

    const events = [...visits.map((a) => visitEvent(a, noteStatus.get(a.appointmentId) || null)), ...reports.map(reportEvent)]
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
      .map(({ sortKey, ...event }) => event);

    return res.status(200).send({
      patient: { _id: String(patient._id), firstname: patient.firstname, lastname: patient.lastname },
      events,
    });
  } catch (error) {
    console.error("Error loading timeline:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
