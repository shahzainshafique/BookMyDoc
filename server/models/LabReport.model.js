const mongoose = require("mongoose");

const valueSchema = new mongoose.Schema(
  {
    name: String,
    value: String,
    unit: String,
    referenceRange: String,
    flag: { type: String, enum: ["low", "normal", "high", "abnormal", "unknown"] },
  },
  { _id: false }
);

// An uploaded lab report and, once the AI has read it, its summaries.
const labReportSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, index: true },
    uploadedBy: { type: String, enum: ["patient", "doctor"], required: true },
    uploaderId: { type: mongoose.Schema.Types.ObjectId, required: true },
    fileId: { type: String, required: true },
    filename: { type: String, required: true },
    contentType: { type: String, required: true },
    size: { type: Number, required: true },
    // processing -> ready | failed | limited | unavailable
    status: {
      type: String,
      enum: ["processing", "ready", "failed", "limited", "unavailable"],
      default: "processing",
    },
    error: String,
    summary: {
      isLabReport: Boolean,
      title: String,
      patientSummary: String,
      clinicalSummary: String,
      values: [valueSchema],
    },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("LabReport", labReportSchema);
