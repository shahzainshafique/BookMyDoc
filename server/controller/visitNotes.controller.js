const VisitNote = require("../models/VisitNote.model");
const { NOTE_FIELDS } = require("../models/VisitNote.model");
const visitNotesAi = require("../lib/visitNotesAi");
const { takeAiQuota } = require("../lib/aiQuota");
const { findVisit, isToday, isOpen } = require("../lib/visits");

const MAX_SEGMENT = 1000;
const MAX_TRANSCRIPT = 60000;
const MAX_FIELD = 4000;
const PATIENT_FIELDS = ["patientSummary", "plan", "followUp"];

const stateOf = (note) => {
  const requested = Boolean(note?.requestedAt);
  const consented = requested && Boolean(note?.consentedAt);
  return { requested, consented, active: consented && !note?.stoppedAt };
};

// What each side may see: the doctor everything; the patient whether notes
// are being taken, and the shared summary, plan and follow-up.
const view = (note, role) => {
  const base = {
    state: stateOf(note),
    declined: Boolean(note?.declinedAt && !note?.requestedAt),
    status: note?.status || "none",
    sharedAt: note?.sharedAt || null,
  };
  if (role === "doctor") {
    return {
      ...base,
      transcript: (note?.transcript || []).map((s) => ({ speaker: s.speaker, text: s.text, at: s.at })),
      notes: note?.notes ? Object.fromEntries(NOTE_FIELDS.map((f) => [f, note.notes[f] || ""])) : null,
      draftedBy: note?.draftedBy || null,
    };
  }
  return {
    ...base,
    notes: note?.status === "shared" ? Object.fromEntries(PATIENT_FIELDS.map((f) => [f, note.notes?.[f] || ""])) : null,
  };
};

// Runs a handler with the visit (if it is the signed-in user's) and its
// notes record, which may not exist yet.
const withVisit = (handler) => async (req, res) => {
  try {
    const visit = await findVisit(req.user, req.params.appointmentId);
    if (!visit) return res.status(404).send({ error: "Visit not found" });
    const note = await VisitNote.findOne({ appointmentId: visit.appt.appointmentId });
    return await handler(req, res, visit, note);
  } catch (error) {
    console.error("Error with visit notes:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

const ensureNote = (visit) =>
  VisitNote.findOneAndUpdate(
    { appointmentId: visit.appt.appointmentId },
    { $setOnInsert: { doctor: visit.doctorId, patient: visit.patientId } },
    { upsert: true, new: true }
  );

const doctorOnly = (req, res, message) => {
  if (req.user.role === "doctor") return false;
  res.status(403).send({ error: message });
  return true;
};

exports.getNotes = withVisit(async (req, res, visit, note) =>
  res.status(200).send({
    ...view(note, req.user.role),
    visit: {
      date: visit.appt.appointmentDate,
      time: visit.appt.appointmentTime,
      status: visit.appt.appointmentStatus,
      doctorName: visit.doctorName,
      patientName: visit.patientName,
      patientId: visit.patientId ? String(visit.patientId) : null,
    },
  })
);

// The doctor asks to take notes. Nothing is transcribed until the patient agrees.
exports.requestNotes = withVisit(async (req, res, visit) => {
  if (doctorOnly(req, res, "Only the doctor can ask to take notes.")) return undefined;
  if (!isOpen(visit.appt) || !isToday(visit.appt)) {
    return res.status(409).send({ error: "Notes can only be taken during the visit, on its day." });
  }
  const note = await VisitNote.findOneAndUpdate(
    { appointmentId: visit.appt.appointmentId },
    {
      $set: { requestedAt: new Date() },
      $unset: { consentedAt: 1, declinedAt: 1, stoppedAt: 1 },
      $setOnInsert: { doctor: visit.doctorId, patient: visit.patientId },
    },
    { upsert: true, new: true }
  );
  return res.status(200).send(view(note, "doctor"));
});

exports.consent = withVisit(async (req, res, visit, note) => {
  if (req.user.role !== "patient") return res.status(403).send({ error: "Only the patient can agree to notes." });
  if (!note?.requestedAt) return res.status(409).send({ error: "Your doctor hasn't asked to take notes." });
  const agree = req.body?.agree === true;
  const update = agree
    ? { $set: { consentedAt: new Date() }, $unset: { declinedAt: 1, stoppedAt: 1 } }
    : { $set: { declinedAt: new Date() }, $unset: { requestedAt: 1, consentedAt: 1 } };
  const saved = await VisitNote.findOneAndUpdate({ _id: note._id }, update, { new: true });
  return res.status(200).send(view(saved, "patient"));
});

// Either side can stop transcription at any time.
exports.stop = withVisit(async (req, res, visit, note) => {
  if (!note) return res.status(200).send(view(null, req.user.role));
  const saved = await VisitNote.findOneAndUpdate({ _id: note._id }, { $set: { stoppedAt: new Date() } }, { new: true });
  return res.status(200).send(view(saved, req.user.role));
});

// A finished line of speech from one side's browser.
exports.addSegment = withVisit(async (req, res, visit, note) => {
  const text = typeof req.body?.text === "string" ? req.body.text.replace(/\s+/g, " ").trim() : "";
  if (!text || text.length > MAX_SEGMENT) {
    return res.status(400).send({ error: `Send between 1 and ${MAX_SEGMENT} characters.` });
  }
  if (!stateOf(note).active || !isOpen(visit.appt) || !isToday(visit.appt)) {
    return res.status(409).send({ error: "Notes aren't being taken in this visit." });
  }
  const saved = await VisitNote.findOneAndUpdate(
    { _id: note._id, transcriptLength: { $lte: MAX_TRANSCRIPT - text.length } },
    { $push: { transcript: { speaker: req.user.role, text } }, $inc: { transcriptLength: text.length } },
    { new: true }
  );
  if (!saved) return res.status(413).send({ error: "The transcript for this visit is full." });
  return res.status(201).send({ count: saved.transcript.length });
});

const dayKey = (date) => new Date(date).toISOString().slice(0, 10);

exports.draft = withVisit(async (req, res, visit, note) => {
  if (doctorOnly(req, res, "Only the doctor can write visit notes.")) return undefined;
  if (!note?.transcript?.length) return res.status(409).send({ error: "There's no transcript to write notes from yet." });
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(503).send({ error: "AI notes aren't switched on for this server. Write the notes yourself below." });
  }
  const limited = await takeAiQuota({ accountId: req.user.id, ip: req.ip });
  if (limited) return res.status(429).send({ error: limited });

  let outcome;
  try {
    outcome = await visitNotesAi.draftVisitNotes({
      transcript: note.transcript.map((s) => ({ speaker: s.speaker, text: s.text })),
      patientName: visit.patientName,
      doctorName: visit.doctorName,
      date: dayKey(visit.appt.appointmentDate),
    });
  } catch (error) {
    console.error("Error drafting visit notes:", error);
    return res.status(502).send({ error: visitNotesAi.FAILED });
  }
  if (outcome.status !== "ready") return res.status(502).send({ error: outcome.error });

  const notes = Object.fromEntries(NOTE_FIELDS.map((f) => [f, String(outcome.notes[f] || "").slice(0, MAX_FIELD)]));
  const saved = await VisitNote.findOneAndUpdate(
    { _id: note._id },
    { $set: { notes, draftedBy: "ai", status: note.status === "shared" ? "shared" : "draft" } },
    { new: true }
  );
  return res.status(200).send(view(saved, "doctor"));
});

// The doctor saves the notes, and optionally shares the patient's part.
exports.save = withVisit(async (req, res, visit, note) => {
  if (doctorOnly(req, res, "Only the doctor can write visit notes.")) return undefined;
  const input = req.body?.notes;
  if (!input || typeof input !== "object") return res.status(400).send({ error: "Send the notes to save." });
  const notes = {};
  for (const f of NOTE_FIELDS) {
    const value = input[f] === undefined || input[f] === null ? "" : input[f];
    if (typeof value !== "string" || value.length > MAX_FIELD) {
      return res.status(400).send({ error: `Keep each part under ${MAX_FIELD} characters.` });
    }
    notes[f] = value.trim();
  }
  const share = req.body?.share === true;
  if (share && !notes.patientSummary) {
    return res.status(400).send({ error: "Write a summary for the patient before sharing." });
  }
  const target = note || (await ensureNote(visit));
  const set = { notes, draftedBy: target.draftedBy || "doctor" };
  if (share) Object.assign(set, { status: "shared", sharedAt: new Date() });
  else if (target.status !== "shared") set.status = "draft";
  const saved = await VisitNote.findOneAndUpdate({ _id: target._id }, { $set: set }, { new: true });
  return res.status(200).send(view(saved, "doctor"));
});
