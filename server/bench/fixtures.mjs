// Test data and a stand-in for the database, so the benchmarks time the
// controllers' own code and never need a running MongoDB.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

// Nothing connects here, so don't let the models queue up index builds.
const mongoose = require("mongoose");
mongoose.set("autoIndex", false);
mongoose.set("autoCreate", false);

export const Doctor = require("../models/Doctors.model");
export const Patient = require("../models/Patients.model");
export const doctorController = require("../controller/doctor.controller");
export const patientController = require("../controller/patient.controller");

const STATUSES = ["pending", "completed", "rescheduled", "cancelled"];
const DAY_MS = 24 * 60 * 60 * 1000;
const FIRST_DAY = Date.UTC(2026, 0, 1);

// A fixed, repeatable id, so every run measures exactly the same data.
export const id = (n) =>
  new mongoose.Types.ObjectId(n.toString(16).padStart(24, "0"));

// A day in the middle of the generated year.
export const TODAY = "2026-07-01";

// Appointments spread over a year in shuffled order, four per patient.
export const makeAppointments = (count, extra = () => ({})) =>
  Array.from({ length: count }, (_, i) => ({
    _id: id(1_000_000 + i),
    appointmentId: `appointment-${i}`,
    appointmentDate: new Date(FIRST_DAY + ((i * 7919) % 365) * DAY_MS),
    appointmentTime: `${String(8 + (i % 10)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`,
    appointmentLocation: "Clinic",
    appointmentStatus: STATUSES[i % STATUSES.length],
    ...extra(i),
  }));

export const makeDoctor = (appointmentCount) =>
  Doctor.hydrate({
    _id: id(1),
    firstname: "Gregory",
    lastname: "House",
    email: "house@example.com",
    specialization: "Diagnostics",
    appointments: makeAppointments(appointmentCount, (i) => ({
      patient: id(10_000 + Math.floor(i / 4)),
    })),
  });

export const makePatient = (n, appointments) =>
  Patient.hydrate({
    _id: id(10_000 + n),
    firstname: "Ana",
    lastname: `Lee ${n}`,
    phonenumber: "03001234567",
    email: `patient-${n}@example.com`,
    appointments,
  });

// A Mongoose query that is already answered: chainable and awaitable.
const answeredQuery = (result) => {
  const query = {
    select: () => query,
    populate: () => query,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return query;
};

// Makes Model[method]() answer with `result`, then returns a function that
// sends one request through the controller and resolves to the response body.
export const request = (Model, method, result, controller, req) => () => {
  Model[method] = () => answeredQuery(result);
  let body;
  const res = {
    // The controllers turn their own errors into a 500. Stop there instead of
    // quietly timing the error path.
    status(code) {
      if (code !== 200) throw new Error(`Expected status 200, got ${code}`);
      return res;
    },
    send(value) {
      body = value;
      return res;
    },
    json(value) {
      return res.send(value);
    },
  };
  return controller({ params: {}, query: {}, body: {}, ...req }, res).then(() => body);
};
