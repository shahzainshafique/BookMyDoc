const mongoose = require("mongoose");
const multer = require("multer");
const LabReport = require("../models/LabReport.model");
const Doctor = require("../models/Doctors.model");
const Patient = require("../models/Patients.model");
const { saveFile, openFile, deleteFile } = require("../config/fileStore");
const { startSummary } = require("../lib/reportJobs");

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (TYPES.includes(file.mimetype)) return cb(null, true);
    const error = new Error("Upload a PDF, JPEG or PNG file.");
    error.status = 400;
    return cb(error);
  },
});

// Takes one file field "file" and turns upload problems into plain errors.
exports.takeFile = (req, res, next) =>
  upload.single("file")(req, res, (error) => {
    if (!error) return next();
    if (error.code === "LIMIT_FILE_SIZE") return res.status(413).send({ error: "Files must be 5 MB or smaller." });
    if (error.status === 400) return res.status(400).send({ error: error.message });
    return res.status(400).send({ error: "Couldn't read the upload. Try again." });
  });

const PATIENT_FIELDS = "firstname lastname";
const isId = (id) => typeof id === "string" && mongoose.Types.ObjectId.isValid(id);

// The patients a doctor may see reports for: anyone they have an appointment with.
const doctorsPatientIds = async (doctorId) => {
  const doctor = await Doctor.findById(doctorId, { "appointments.patient": 1 }).lean();
  return new Set((doctor?.appointments || []).map((a) => String(a.patient)));
};

// The report with this id, if the signed-in user may see it; otherwise null.
const findAccessible = async (req, id) => {
  if (!isId(id)) return null;
  const report = await LabReport.findById(id).populate("patient", PATIENT_FIELDS);
  if (!report) return null;
  const patientId = String(report.patient._id);
  if (req.user.role === "patient") return patientId === req.user.id ? report : null;
  return (await doctorsPatientIds(req.user.id)).has(patientId) ? report : null;
};

const who = (req) => ({ accountId: req.user.id, ip: req.ip });

exports.uploadReport = async (req, res) => {
  try {
    if (!req.file) return res.status(400).send({ error: "Choose a file to upload." });

    let patientId = req.user.id;
    if (req.user.role === "doctor") {
      patientId = req.body.patientId;
      if (!isId(patientId)) return res.status(400).send({ error: "Choose the patient this report is for." });
      if (!(await doctorsPatientIds(req.user.id)).has(patientId)) {
        return res.status(403).send({ error: "You can only add reports for your own patients." });
      }
    }
    const patient = await Patient.findById(patientId, { isDemo: 1 }).lean();
    if (!patient) return res.status(404).send({ error: "Patient not found" });

    const filename = (req.file.originalname || "report").slice(0, 120);
    const fileId = await saveFile(req.file.buffer, {
      filename,
      contentType: req.file.mimetype,
      ownerId: patientId,
    });
    const report = await LabReport.create({
      patient: patientId,
      uploadedBy: req.user.role,
      uploaderId: req.user.id,
      fileId,
      filename,
      contentType: req.file.mimetype,
      size: req.file.size,
      isDemo: Boolean(patient.isDemo),
    });
    startSummary(report._id, who(req));
    await report.populate("patient", PATIENT_FIELDS);
    return res.status(201).send(report);
  } catch (error) {
    console.error("Error uploading lab report:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

exports.listReports = async (req, res) => {
  try {
    let filter;
    if (req.user.role === "patient") {
      filter = { patient: req.user.id };
    } else {
      const ids = await doctorsPatientIds(req.user.id);
      const wanted = req.query.patientId;
      if (wanted !== undefined) {
        if (!isId(wanted) || !ids.has(wanted)) return res.status(200).send([]);
        filter = { patient: wanted };
      } else {
        filter = { patient: { $in: [...ids] } };
      }
    }
    const reports = await LabReport.find(filter).sort({ createdAt: -1 }).limit(100).populate("patient", PATIENT_FIELDS);
    return res.status(200).send(reports);
  } catch (error) {
    console.error("Error listing lab reports:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

exports.getReport = async (req, res) => {
  try {
    const report = await findAccessible(req, req.params.id);
    if (!report) return res.status(404).send({ error: "Report not found" });
    return res.status(200).send(report);
  } catch (error) {
    console.error("Error loading lab report:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

exports.getReportFile = async (req, res, next) => {
  try {
    const report = await findAccessible(req, req.params.id);
    const file = report && (await openFile(report.fileId));
    if (!file) return res.status(404).send({ error: "Report not found" });
    res.set({
      "Content-Type": report.contentType,
      "Content-Length": String(file.length),
      "Content-Disposition": `inline; filename="${report.filename.replace(/[^\w.\- ]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    file.stream.on("error", next).pipe(res);
  } catch (error) {
    next(error);
  }
};

exports.retryReport = async (req, res) => {
  try {
    const report = await findAccessible(req, req.params.id);
    if (!report) return res.status(404).send({ error: "Report not found" });
    if (report.status === "ready") return res.status(409).send({ error: "This report already has a summary." });
    // A report left "processing" by a restart can be retried after a while.
    const stuck = Date.now() - report.updatedAt.getTime() > 5 * 60 * 1000;
    if (report.status === "processing" && !stuck) {
      return res.status(409).send({ error: "This report is still being read." });
    }
    report.status = "processing";
    report.error = undefined;
    await report.save();
    startSummary(report._id, who(req));
    return res.status(200).send(report);
  } catch (error) {
    console.error("Error retrying lab report:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

// The patient can delete any of their reports; a doctor only the ones they added.
exports.deleteReport = async (req, res) => {
  try {
    const report = await findAccessible(req, req.params.id);
    if (!report) return res.status(404).send({ error: "Report not found" });
    if (req.user.role === "doctor" && String(report.uploaderId) !== req.user.id) {
      return res.status(403).send({ error: "Only the patient or the doctor who added it can delete this report." });
    }
    await LabReport.deleteOne({ _id: report._id });
    await deleteFile(report.fileId);
    return res.status(204).send();
  } catch (error) {
    console.error("Error deleting lab report:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
