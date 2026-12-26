const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const request = require("supertest");
const jwt = require("jsonwebtoken");

const app = require("../app");

let replSet;

const ALL_WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map(
  (dayOfWeek) => ({ dayOfWeek, startTime: "00:00", endTime: "23:30" })
);

// Transactions need a replica set, so tests run against a one-node set.
// Set MONGOMS_SYSTEM_BINARY to use a local mongod instead of a download.
const startDb = async () => {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  await mongoose.connect(replSet.getUri());
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.init())
  );
};

const clearDb = async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
};

const stopDb = async () => {
  await mongoose.disconnect();
  if (replSet) await replSet.stop();
};

// Silence the controllers' expected error logging during tests.
const quietConsole = () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
};

const api = () => request(app);

const doctorData = (overrides = {}) => ({
  firstname: "Gregory",
  lastname: "House",
  email: "house@example.com",
  password: "Secret123!",
  specialization: "Diagnostics",
  ...overrides,
});

const patientData = (overrides = {}) => ({
  firstname: "Ana",
  lastname: "Lee",
  phonenumber: "03001234567",
  email: "ana@example.com",
  password: "Secret123!",
  ...overrides,
});

// Signs a doctor up and marks the email as verified, as the OTP step would.
const signUpAndLoginDoctor = async (overrides = {}) => {
  const data = doctorData(overrides);
  await api().post("/api/doctor/signup").send(data).expect(200);
  await mongoose.model("Doctor").updateOne(
    { email: data.email.toLowerCase() },
    // Open every day, all day, so tests that aren't about working hours
    // can book any half-hour slot.
    { $set: { isVerified: true, availableSlots: ALL_WEEK } }
  );
  const res = await api()
    .post("/api/doctor/login")
    .send({ email: data.email, password: data.password })
    .expect(200);
  return { token: res.body.token, doctor: res.body.doctor };
};

const signUpAndLoginPatient = async (overrides = {}) => {
  const data = patientData(overrides);
  await api().post("/api/patient/signup").send(data).expect(200);
  const res = await api()
    .post("/api/patient/login")
    .send({ email: data.email, password: data.password })
    .expect(200);
  return { token: res.body.token, patient: res.body.patient };
};

const tokenFor = (id, role) =>
  jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

const futureDate = (days = 7) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split("T")[0];
};

const uploadsDir = path.join(__dirname, "../uploads");
const listUploads = () =>
  fs.existsSync(uploadsDir) ? new Set(fs.readdirSync(uploadsDir)) : new Set();

// A visit booked through the API, then moved to the given day (YYYY-MM-DD)
// and status straight in the database, since booking refuses past times.
const visitOn = async (dayKey, status = "pending", { doctorOverrides = {}, patientOverrides = {} } = {}) => {
  const { token: doctorToken, doctor } = await signUpAndLoginDoctor(doctorOverrides);
  const { token: patientToken, patient } = await signUpAndLoginPatient(patientOverrides);
  await api().post("/api/patient/book-appointment").set("Authorization", patientToken)
    .send({ doctorId: doctor._id, appointmentDate: futureDate(2), appointmentTime: "10:00", appointmentLocation: "Clinic" })
    .expect(201);
  const p = await mongoose.model("Patient").findById(patient._id);
  const appointmentId = p.appointments[p.appointments.length - 1].appointmentId;
  const set = {
    "appointments.$.appointmentDate": new Date(`${dayKey}T00:00:00Z`),
    "appointments.$.appointmentStatus": status,
  };
  await mongoose.model("Patient").updateOne({ _id: patient._id, "appointments.appointmentId": appointmentId }, { $set: set });
  await mongoose.model("Doctor").updateOne({ _id: doctor._id, "appointments.appointmentId": appointmentId }, { $set: set });
  return { doctorToken, doctor, patientToken, patient, appointmentId };
};

const todayKey = () => new Date().toISOString().slice(0, 10);

module.exports = {
  visitOn,
  todayKey,
  api,
  startDb,
  clearDb,
  stopDb,
  quietConsole,
  doctorData,
  patientData,
  signUpAndLoginDoctor,
  signUpAndLoginPatient,
  tokenFor,
  futureDate,
  uploadsDir,
  listUploads,
};
