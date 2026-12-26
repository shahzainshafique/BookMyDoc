const mongoose = require("mongoose");
const h = require("./helpers");
const visitNotesAi = require("../lib/visitNotesAi");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);

const NOTES = {
  complaint: "Headaches for three weeks",
  history: "Daily headaches, worse in the evening. No visual changes.",
  findings: "Reported only; no examination over video.",
  assessment: "Likely tension-type headache.",
  plan: "Keep a headache diary. Paracetamol as needed. Reduce screen time.",
  followUp: "Video visit in four weeks, sooner if headaches change.",
  patientSummary: "Your headaches sound like tension headaches. Keep a diary and book again in four weeks.",
};

beforeEach(() => {
  h.quietConsole();
  process.env.ANTHROPIC_API_KEY = "test-key";
  delete process.env.AI_ACCOUNT_DAILY_LIMIT;
  jest.spyOn(visitNotesAi, "draftVisitNotes").mockResolvedValue({ status: "ready", notes: NOTES });
});
afterEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  jest.restoreAllMocks();
});

const base = (id) => `/api/visits/${id}/notes`;
const get = (token, id) => h.api().get(base(id)).set("Authorization", token);
const post = (token, id, path, body) => h.api().post(`${base(id)}/${path}`).set("Authorization", token).send(body);

// Today's visit with transcription agreed by both sides.
const agreedVisit = async () => {
  const v = await h.visitOn(h.todayKey());
  await post(v.doctorToken, v.appointmentId, "request").expect(200);
  await post(v.patientToken, v.appointmentId, "consent", { agree: true }).expect(200);
  return v;
};

test("transcription starts only once the doctor asks and the patient agrees", async () => {
  const v = await h.visitOn(h.todayKey());
  const first = (await get(v.patientToken, v.appointmentId).expect(200)).body;
  expect(first.state).toEqual({ requested: false, consented: false, active: false });
  expect(first.visit).toMatchObject({ time: "10:00", status: "pending", patientId: String(v.patient._id) });
  expect(first.visit.doctorName).toMatch(/^Dr\. /);

  await post(v.patientToken, v.appointmentId, "segments", { text: "Hello doctor" }).expect(409);
  expect((await post(v.patientToken, v.appointmentId, "request").expect(403)).body.error).toBe("Only the doctor can ask to take notes.");

  await post(v.doctorToken, v.appointmentId, "request").expect(200);
  expect((await get(v.patientToken, v.appointmentId)).body.state).toEqual({ requested: true, consented: false, active: false });
  expect((await post(v.doctorToken, v.appointmentId, "segments", { text: "How are you?" }).expect(409)).body.error)
    .toBe("Notes aren't being taken in this visit.");

  await post(v.patientToken, v.appointmentId, "consent", { agree: true }).expect(200);
  expect((await get(v.doctorToken, v.appointmentId)).body.state).toEqual({ requested: true, consented: true, active: true });
});

test("a patient who says no stops the request", async () => {
  const v = await h.visitOn(h.todayKey());
  await post(v.doctorToken, v.appointmentId, "request").expect(200);
  await post(v.patientToken, v.appointmentId, "consent", { agree: false }).expect(200);
  expect((await get(v.doctorToken, v.appointmentId)).body.state).toEqual({ requested: false, consented: false, active: false });
  expect((await get(v.doctorToken, v.appointmentId)).body.declined).toBe(true);
  await post(v.doctorToken, v.appointmentId, "consent", { agree: true }).expect(403);
});

test("each side's speech is kept with who said it, in order", async () => {
  const v = await agreedVisit();
  await post(v.doctorToken, v.appointmentId, "segments", { text: "  What brings you in today?  " }).expect(201);
  await post(v.patientToken, v.appointmentId, "segments", { text: "I've had headaches for three weeks." }).expect(201);
  const { body } = await get(v.doctorToken, v.appointmentId).expect(200);
  expect(body.transcript.map((s) => [s.speaker, s.text])).toEqual([
    ["doctor", "What brings you in today?"],
    ["patient", "I've had headaches for three weeks."],
  ]);
  // The patient doesn't see the raw transcript or the draft.
  const patientView = (await get(v.patientToken, v.appointmentId)).body;
  expect(patientView.transcript).toBeUndefined();
  expect(patientView.notes).toBeNull();
});

test("stopping ends transcription, and segments are checked", async () => {
  const v = await agreedVisit();
  await post(v.patientToken, v.appointmentId, "segments", { text: "" }).expect(400);
  await post(v.patientToken, v.appointmentId, "segments", { text: "x".repeat(1001) }).expect(400);
  await post(v.patientToken, v.appointmentId, "stop").expect(200);
  expect((await get(v.doctorToken, v.appointmentId)).body.state.active).toBe(false);
  await post(v.doctorToken, v.appointmentId, "segments", { text: "Still talking" }).expect(409);
});

test("a full transcript takes no more", async () => {
  const v = await agreedVisit();
  const line = "y".repeat(1000);
  for (let i = 0; i < 60; i += 1) await post(v.doctorToken, v.appointmentId, "segments", { text: line }).expect(201);
  expect((await post(v.doctorToken, v.appointmentId, "segments", { text: line }).expect(413)).body.error)
    .toBe("The transcript for this visit is full.");
});

test("the doctor drafts notes from the transcript, edits them and shares them", async () => {
  const v = await agreedVisit();
  await post(v.doctorToken, v.appointmentId, "segments", { text: "What brings you in today?" });
  await post(v.patientToken, v.appointmentId, "segments", { text: "Headaches for three weeks." });

  const drafted = (await post(v.doctorToken, v.appointmentId, "draft").expect(200)).body;
  expect(drafted.notes).toEqual(NOTES);
  expect(drafted.status).toBe("draft");
  const call = visitNotesAi.draftVisitNotes.mock.calls[0][0];
  expect(call.transcript).toEqual([
    { speaker: "doctor", text: "What brings you in today?" },
    { speaker: "patient", text: "Headaches for three weeks." },
  ]);
  expect(call.patientName).toMatch(/\w+ \w+/);

  // Not shared yet, so the patient sees nothing.
  expect((await get(v.patientToken, v.appointmentId)).body.notes).toBeNull();

  const edited = { ...NOTES, plan: "Headache diary for four weeks." };
  const saved = (await h.api().put(base(v.appointmentId)).set("Authorization", v.doctorToken)
    .send({ notes: edited, share: true }).expect(200)).body;
  expect(saved.status).toBe("shared");
  expect(saved.notes.plan).toBe("Headache diary for four weeks.");

  const patientView = (await get(v.patientToken, v.appointmentId)).body;
  expect(patientView.status).toBe("shared");
  expect(patientView.notes).toEqual({
    patientSummary: NOTES.patientSummary,
    plan: "Headache diary for four weeks.",
    followUp: NOTES.followUp,
  });
});

test("drafting needs a transcript, a key and quota", async () => {
  const v = await h.visitOn(h.todayKey());
  expect((await post(v.doctorToken, v.appointmentId, "draft").expect(409)).body.error)
    .toBe("There's no transcript to write notes from yet.");

  await post(v.doctorToken, v.appointmentId, "request");
  await post(v.patientToken, v.appointmentId, "consent", { agree: true });
  await post(v.doctorToken, v.appointmentId, "segments", { text: "Hello there" });

  delete process.env.ANTHROPIC_API_KEY;
  expect((await post(v.doctorToken, v.appointmentId, "draft").expect(503)).body.error)
    .toBe("AI notes aren't switched on for this server. Write the notes yourself below.");

  process.env.ANTHROPIC_API_KEY = "test-key";
  process.env.AI_ACCOUNT_DAILY_LIMIT = "0";
  expect((await post(v.doctorToken, v.appointmentId, "draft").expect(429)).body.error).toMatch(/limit/);
  delete process.env.AI_ACCOUNT_DAILY_LIMIT;

  visitNotesAi.draftVisitNotes.mockResolvedValueOnce({ status: "failed", error: "Couldn't write notes from this visit. Try again in a moment." });
  expect((await post(v.doctorToken, v.appointmentId, "draft").expect(502)).body.error).toMatch(/Couldn't write notes/);
  visitNotesAi.draftVisitNotes.mockRejectedValueOnce(new Error("boom"));
  await post(v.doctorToken, v.appointmentId, "draft").expect(502);
});

test("saving checks the notes and only the doctor can", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  const put = (token, body) => h.api().put(base(v.appointmentId)).set("Authorization", token).send(body);
  await put(v.patientToken, { notes: NOTES }).expect(403);
  expect((await put(v.doctorToken, { notes: { ...NOTES, plan: "p".repeat(4001) } }).expect(400)).body.error)
    .toBe("Keep each part under 4000 characters.");
  expect((await put(v.doctorToken, { notes: { ...NOTES, assessment: 5 } }).expect(400)).body.error)
    .toBe("Keep each part under 4000 characters.");
  expect((await put(v.doctorToken, { notes: { complaint: "", patientSummary: "" }, share: true }).expect(400)).body.error)
    .toBe("Write a summary for the patient before sharing.");
  // Notes can be written by hand for a past visit, with no transcript.
  const saved = (await put(v.doctorToken, { notes: { complaint: "Follow-up", plan: "Carry on" } }).expect(200)).body;
  expect(saved.status).toBe("draft");
  expect(saved.notes).toMatchObject({ complaint: "Follow-up", plan: "Carry on", history: "" });
});

test("transcription only happens on the day of the visit", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  expect((await post(v.doctorToken, v.appointmentId, "request").expect(409)).body.error)
    .toBe("Notes can only be taken during the visit, on its day.");
});

test("strangers can't see or change a visit's notes", async () => {
  const v = await agreedVisit();
  const { token: other } = await h.signUpAndLoginPatient({ email: "other@example.com" });
  const { token: otherDoc } = await h.signUpAndLoginDoctor({ email: "other.doc@example.com" });
  await get(other, v.appointmentId).expect(404);
  await get(otherDoc, v.appointmentId).expect(404);
  await post(otherDoc, v.appointmentId, "segments", { text: "Sneaky" }).expect(404);
  await get(h.tokenFor(new mongoose.Types.ObjectId(), "admin"), v.appointmentId).expect(403);
});
