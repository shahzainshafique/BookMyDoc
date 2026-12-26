const mongoose = require("mongoose");
const {
  api,
  startDb,
  clearDb,
  stopDb,
  quietConsole,
  doctorData,
  patientData,
} = require("./helpers");
const { buildDemoData } = require("../demo/demoData");
const {
  resetDemo,
  DEMO_DOCTOR_EMAIL,
  DEMO_PATIENT_EMAIL,
} = require("../demo/seed");

const Doctor = () => mongoose.model("Doctor");
const Patient = () => mongoose.model("Patient");

const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
const toMinutes = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

beforeAll(startDb);
afterEach(clearDb);
afterAll(stopDb);
beforeEach(quietConsole);
afterEach(() => jest.restoreAllMocks());

describe("buildDemoData", () => {
  const now = new Date("2027-03-10T15:00:00Z");
  const data = buildDemoData(now);

  test("has 8 doctors and 10 patients, led by the demo accounts", () => {
    expect(data.doctors).toHaveLength(8);
    expect(data.patients).toHaveLength(10);
    expect(data.doctors[0].email).toBe(DEMO_DOCTOR_EMAIL);
    expect(data.patients[0].email).toBe(DEMO_PATIENT_EMAIL);
  });

  test("gives the demo doctor exactly 4 appointments today", () => {
    const today = data.doctors[0].appointments.filter(
      (a) => dayKey(a.appointmentDate) === "2027-03-10"
    );
    expect(today).toHaveLength(4);
  });

  test("puts the demo patient in one of today's visits, so the video demo works from both sides", () => {
    const today = data.doctors[0].appointments.filter((a) => dayKey(a.appointmentDate) === "2027-03-10");
    const shared = today.filter((a) => String(a.patient) === String(data.patients[0]._id));
    expect(shared).toHaveLength(1);
    expect(shared[0].appointmentStatus).toBe("pending");
    expect(data.patients[0].appointments.some((a) => a.appointmentId === shared[0].appointmentId)).toBe(true);
  });

  test("books every appointment inside the doctor's working hours", () => {
    for (const doctor of data.doctors) {
      for (const a of doctor.appointments) {
        const day = DAYS[new Date(a.appointmentDate).getUTCDay()];
        const slot = doctor.availableSlots.find((s) => s.dayOfWeek === day);
        expect(slot).toBeDefined();
        const t = toMinutes(a.appointmentTime);
        expect(t).toBeGreaterThanOrEqual(toMinutes(slot.startTime));
        expect(t).toBeLessThan(toMinutes(slot.endTime));
      }
    }
  });

  test("stores each appointment once on a doctor and once on a patient", () => {
    const count = new Map();
    const bump = (id) => count.set(id, (count.get(id) || 0) + 1);
    data.doctors.forEach((d) => d.appointments.forEach((a) => bump(`d:${a.appointmentId}`)));
    data.patients.forEach((p) => p.appointments.forEach((a) => bump(`p:${a.appointmentId}`)));
    const ids = new Set([...count.keys()].map((k) => k.slice(2)));
    for (const id of ids) {
      expect(count.get(`d:${id}`)).toBe(1);
      expect(count.get(`p:${id}`)).toBe(1);
    }
  });
});

describe("resetDemo", () => {
  test("seeds verified demo accounts on an empty database", async () => {
    const counts = await resetDemo();
    expect(counts.doctors).toBe(8);
    expect(counts.patients).toBe(10);
    expect(counts.appointments).toBeGreaterThan(30);
    const doctors = await Doctor().find({});
    expect(doctors).toHaveLength(8);
    doctors.forEach((d) => {
      expect(d.isDemo).toBe(true);
      expect(d.isVerified).toBe(true);
    });
  });

  test("running twice leaves no duplicates", async () => {
    await resetDemo();
    await resetDemo();
    expect(await Doctor().countDocuments({ isDemo: true })).toBe(8);
    expect(await Patient().countDocuments({ isDemo: true })).toBe(10);
  });

  test("leaves real accounts unchanged", async () => {
    await api().post("/api/doctor/signup").send(doctorData()).expect(200);
    await api().post("/api/patient/signup").send(patientData()).expect(200);
    const before = {
      d: await Doctor().findOne({ email: "house@example.com" }).lean(),
      p: await Patient().findOne({ email: "ana@example.com" }).lean(),
    };
    await resetDemo();
    expect(await Doctor().findOne({ email: "house@example.com" }).lean()).toEqual(before.d);
    expect(await Patient().findOne({ email: "ana@example.com" }).lean()).toEqual(before.p);
  });

  test("removes a real patient's appointment with a deleted demo doctor", async () => {
    await resetDemo();
    await api().post("/api/patient/signup").send(patientData()).expect(200);
    const demoDoctor = await Doctor().findOne({ email: DEMO_DOCTOR_EMAIL });
    const date = new Date("2027-03-12T00:00:00Z");
    const withDemo = { appointmentId: "with-demo", doctor: demoDoctor._id, appointmentDate: date, appointmentTime: "10:00", appointmentLocation: "Clinic" };
    const other = { appointmentId: "other", doctor: new mongoose.Types.ObjectId(), appointmentDate: date, appointmentTime: "11:00", appointmentLocation: "Clinic" };
    await Patient().updateOne({ email: "ana@example.com" }, { $push: { appointments: { $each: [withDemo, other] } } });
    await Doctor().updateOne({ _id: demoDoctor._id }, {
      $push: { appointments: { appointmentId: "with-demo", patient: new mongoose.Types.ObjectId(), appointmentDate: date, appointmentTime: "10:00", appointmentLocation: "Clinic" } },
    });

    await resetDemo();

    const ana = await Patient().findOne({ email: "ana@example.com" });
    expect(ana.appointments.map((a) => a.appointmentId)).toEqual(["other"]);
  });
});

describe("demo lab reports", () => {
  const LabReport = () => mongoose.model("LabReport");
  const files = () => mongoose.connection.db.collection("files.files");

  test("come with summaries and a real PDF, and don't pile up", async () => {
    await resetDemo();
    await resetDemo();
    const reports = await LabReport().find({}).lean();
    expect(reports).toHaveLength(3);
    reports.forEach((r) => {
      expect(r.status).toBe("ready");
      expect(r.isDemo).toBe(true);
      expect(r.summary.values.length).toBeGreaterThan(0);
    });
    expect(await files().countDocuments()).toBe(3);
    const demoPatient = await Patient().findOne({ email: "demo.patient@bookmydoc.dev" });
    expect(reports.filter((r) => String(r.patient) === String(demoPatient._id))).toHaveLength(2);
  });

  test("visitors' uploads to demo accounts are wiped too", async () => {
    await resetDemo();
    const demoPatient = await Patient().findOne({ email: "demo.patient@bookmydoc.dev" });
    await LabReport().create({
      patient: demoPatient._id, uploadedBy: "patient", uploaderId: demoPatient._id,
      fileId: "x", filename: "x.pdf", contentType: "application/pdf", size: 1, isDemo: true,
    });
    await resetDemo();
    expect(await LabReport().countDocuments()).toBe(3);
  });

  test("the sample PDF is a well-formed PDF", () => {
    const { buildLabPdf } = require("../demo/samplePdf");
    const pdf = buildLabPdf({ lab: "Lab", title: "CBC", patientName: "A (B)", date: "1 Jan", rows: [{ name: "Hb", value: "11", unit: "g/dL", referenceRange: "12-15", flag: "low" }] }).toString("latin1");
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    const xref = Number(pdf.match(/startxref\n(\d+)/)[1]);
    expect(pdf.slice(xref, xref + 4)).toBe("xref");
    expect(pdf).toContain("(Patient: A \\(B\\))");
  });
});

test("demo reports are dated in the past, as set", async () => {
  const now = new Date("2026-12-26T12:00:00Z");
  await resetDemo({ now });
  const dates = (await mongoose.model("LabReport").find({}).sort({ createdAt: -1 }).lean()).map((r) => r.createdAt.toISOString().slice(0, 10));
  expect(dates).toEqual(["2026-12-20", "2026-12-12", "2026-11-16"]);
});

describe("demo visit notes", () => {
  const VisitNote = () => mongoose.model("VisitNote");

  test("the demo patient's last visit with the demo doctor has shared notes, and they don't pile up", async () => {
    await resetDemo();
    await resetDemo();
    const notes = await VisitNote().find({}).lean();
    expect(notes).toHaveLength(1);
    const [note] = notes;
    expect(note.status).toBe("shared");
    expect(note.transcript.length).toBeGreaterThan(5);
    expect(note.notes.patientSummary).toMatch(/iron/);

    const demoPatient = await Patient().findOne({ email: "demo.patient@bookmydoc.dev" });
    const visit = demoPatient.appointments.find((a) => a.appointmentId === note.appointmentId);
    expect(visit.appointmentStatus).toBe("completed");
    expect(String(visit.doctor)).toBe(String(note.doctor));
    expect(String(note.patient)).toBe(String(demoPatient._id));
  });

  test("notes a visitor started on a demo visit are wiped", async () => {
    await resetDemo();
    const demoPatient = await Patient().findOne({ email: "demo.patient@bookmydoc.dev" });
    const today = demoPatient.appointments.find((a) => a.appointmentStatus === "pending");
    await VisitNote().create({ appointmentId: today.appointmentId, doctor: today.doctor, patient: demoPatient._id });
    await resetDemo();
    expect(await VisitNote().countDocuments()).toBe(1);
  });
});

describe("demo messages", () => {
  const Message = () => mongoose.model("Message");

  test("seed threads with the demo doctor, with unread messages for both demo accounts, and don't pile up", async () => {
    await resetDemo();
    await resetDemo();
    const demoPatient = await Patient().findOne({ email: "demo.patient@bookmydoc.dev" });
    const all = await Message().find({}).lean();
    expect(all.length).toBeGreaterThan(4);
    expect(all.every((m) => m.isDemo)).toBe(true);
    const unreadForPatient = all.filter((m) => String(m.patient) === String(demoPatient._id) && m.from === "doctor" && !m.readAt);
    const unreadForDoctor = all.filter((m) => m.from === "patient" && !m.readAt);
    expect(unreadForPatient).toHaveLength(1);
    expect(unreadForDoctor).toHaveLength(2);
    // Every thread is between people with a visit together.
    for (const m of all) {
      const p = await Patient().findById(m.patient);
      expect(p.appointments.some((a) => String(a.doctor) === String(m.doctor))).toBe(true);
    }
  });

  test("messages a visitor sent on demo accounts are wiped", async () => {
    await resetDemo();
    const demoPatient = await Patient().findOne({ email: "demo.patient@bookmydoc.dev" });
    const before = await Message().countDocuments();
    await Message().create({ doctor: demoPatient.appointments[0].doctor, patient: demoPatient._id, from: "patient", text: "Visitor test" });
    await resetDemo();
    expect(await Message().countDocuments()).toBe(before);
  });
});
