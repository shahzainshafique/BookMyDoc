const mongoose = require("mongoose");
const h = require("./helpers");
const labAi = require("../lib/labReportAi");
const jobs = require("../lib/reportJobs");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);

const SUMMARY = {
  isLabReport: true,
  title: "Lipid panel",
  patientSummary: "p",
  clinicalSummary: "c",
  values: [
    { name: "LDL", value: "4.2", unit: "mmol/L", referenceRange: "<3.0", flag: "high" },
    { name: "HDL", value: "1.3", unit: "mmol/L", referenceRange: ">1.0", flag: "normal" },
  ],
};

beforeEach(() => {
  h.quietConsole();
  process.env.ANTHROPIC_API_KEY = "test-key";
  jest.spyOn(labAi, "summarizeLabReport").mockResolvedValue({ status: "ready", summary: SUMMARY });
});
afterEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  jest.restoreAllMocks();
});

const book = (token, doctorId, days, time = "10:00") =>
  h.api().post("/api/patient/book-appointment").set("Authorization", token)
    .send({ doctorId, appointmentDate: h.futureDate(days), appointmentTime: time, appointmentLocation: "Clinic" })
    .expect(201);
const uploadPdf = (token) =>
  h.api().post("/api/reports").set("Authorization", token)
    .attach("file", Buffer.from("%PDF-1.4\n%%EOF\n"), { filename: "lipids.pdf", contentType: "application/pdf" })
    .expect(201);
const timeline = (token, query = "") => h.api().get(`/api/timeline${query}`).set("Authorization", token);

test("a patient sees visits and reports together, newest first", async () => {
  const { token: d1Token, doctor: d1 } = await h.signUpAndLoginDoctor();
  const { doctor: d2 } = await h.signUpAndLoginDoctor({ email: "second@example.com", firstname: "Lisa", lastname: "Cuddy" });
  const { token, patient } = await h.signUpAndLoginPatient();
  await book(token, d1._id, 3);
  await book(token, d2._id, 10, "11:30");
  const report = (await uploadPdf(token)).body;
  await jobs.settled();

  const { body } = await timeline(token).expect(200);
  expect(body.patient).toEqual({ _id: patient._id, firstname: "Ana", lastname: "Lee" });
  expect(body.events.map((e) => e.type)).toEqual(["visit", "visit", "report"]);

  const [later, sooner, rep] = body.events;
  expect(later).toMatchObject({
    type: "visit", time: "11:30", location: "Clinic", status: "pending",
    doctor: { _id: String(d2._id), firstname: "Lisa", lastname: "Cuddy" },
  });
  expect(later.date.slice(0, 10)).toBe(h.futureDate(10));
  expect(typeof later.id).toBe("string");
  expect(sooner.doctor.lastname).toBe(d1.lastname);
  expect(rep).toMatchObject({
    type: "report", id: report._id, title: "Lipid panel", status: "ready",
    outOfRange: 1, total: 2, uploadedBy: "patient",
  });
  expect(rep.date).toBe(report.createdAt);
  void d1Token;
});

test("a report still being read shows its file name", async () => {
  let finish;
  labAi.summarizeLabReport.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
  const { token } = await h.signUpAndLoginPatient();
  await uploadPdf(token);
  const { body } = await timeline(token).expect(200);
  expect(body.events[0]).toMatchObject({ type: "report", title: "lipids", status: "processing", outOfRange: 0, total: 0 });
  while (!finish) await new Promise((r) => setTimeout(r, 10));
  finish({ status: "ready", summary: SUMMARY });
  await jobs.settled();
});

test("an empty record is an empty list", async () => {
  const { token } = await h.signUpAndLoginPatient();
  expect((await timeline(token).expect(200)).body.events).toEqual([]);
});

describe("a doctor", () => {
  test("sees a patient's reports and only their own visits with them", async () => {
    const { token: doctorToken, doctor } = await h.signUpAndLoginDoctor();
    const { doctor: other } = await h.signUpAndLoginDoctor({ email: "second@example.com" });
    const { token, patient } = await h.signUpAndLoginPatient();
    await book(token, doctor._id, 3);
    await book(token, other._id, 5);
    await uploadPdf(token);
    await jobs.settled();

    const { body } = await timeline(doctorToken, `?patientId=${patient._id}`).expect(200);
    expect(body.patient.firstname).toBe("Ana");
    expect(body.events.map((e) => e.type).sort()).toEqual(["report", "visit"]);
    expect(body.events.find((e) => e.type === "visit").doctor._id).toBe(String(doctor._id));
  });

  test("can't open a stranger's timeline, and must name a patient", async () => {
    const { token: doctorToken } = await h.signUpAndLoginDoctor();
    const { patient } = await h.signUpAndLoginPatient();
    expect((await timeline(doctorToken, `?patientId=${patient._id}`).expect(404)).body.error).toBe("Patient not found");
    expect((await timeline(doctorToken, "?patientId=nope").expect(404)).body.error).toBe("Patient not found");
    expect((await timeline(doctorToken).expect(400)).body.error).toBe("Choose a patient.");
  });
});

test("only patients and doctors get in", async () => {
  await h.api().get("/api/timeline").expect(401);
  await timeline(h.tokenFor(new mongoose.Types.ObjectId(), "admin")).expect(403);
});

test("visits with notes say so: shared ones to the patient, any to the doctor", async () => {
  const VisitNote = mongoose.model("VisitNote");
  const v = await h.visitOn("2026-01-05", "completed");
  const tl = (token, q = "") => h.api().get(`/api/timeline${q}`).set("Authorization", token);
  const visitOf = (body) => body.events.find((e) => e.type === "visit");
  expect(visitOf((await tl(v.patientToken)).body).notes).toBeNull();

  await VisitNote.create({ appointmentId: v.appointmentId, doctor: v.doctor._id, patient: v.patient._id, status: "draft", notes: { plan: "x" } });
  expect(visitOf((await tl(v.patientToken)).body).notes).toBeNull();
  expect(visitOf((await tl(v.doctorToken, `?patientId=${v.patient._id}`)).body).notes).toBe("draft");

  await VisitNote.updateOne({ appointmentId: v.appointmentId }, { status: "shared" });
  expect(visitOf((await tl(v.patientToken)).body).notes).toBe("shared");
});
