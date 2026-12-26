const mongoose = require("mongoose");

const NOTE_FIELDS = ["complaint", "history", "findings", "assessment", "plan", "followUp", "patientSummary"];

const notesShape = Object.fromEntries(NOTE_FIELDS.map((f) => [f, { type: String, default: "" }]));

// Notes for one video visit: the transcript both sides agreed to, and the
// doctor's notes, drafted by AI or written by hand. Shared notes are what
// the patient sees (the summary, plan and follow-up only).
const visitNoteSchema = new mongoose.Schema(
  {
    appointmentId: { type: String, required: true, unique: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    requestedAt: Date,
    consentedAt: Date,
    declinedAt: Date,
    stoppedAt: Date,
    transcript: [
      {
        _id: false,
        speaker: { type: String, enum: ["doctor", "patient"], required: true },
        text: { type: String, required: true },
        at: { type: Date, default: Date.now },
      },
    ],
    transcriptLength: { type: Number, default: 0 },
    notes: { type: notesShape, default: null },
    draftedBy: { type: String, enum: ["ai", "doctor"], default: null },
    status: { type: String, enum: ["none", "draft", "shared"], default: "none" },
    sharedAt: Date,
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.models.VisitNote || mongoose.model("VisitNote", visitNoteSchema);
module.exports.NOTE_FIELDS = NOTE_FIELDS;
