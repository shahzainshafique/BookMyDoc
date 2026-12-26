// Speed checks for booking slots and the patient timeline.
// Run with `npm run bench`.
import { createRequire } from "node:module";
import { scale, run } from "benchguard";
import { Patient, TODAY, id, makeAppointments } from "./fixtures.mjs";

const require = createRequire(import.meta.url);
const { daySlots, checkBookable } = require("../lib/schedule");
const LabReport = require("../models/LabReport.model");
const VisitNote = require("../models/VisitNote.model");
const { getTimeline } = require("../controller/timeline.controller");

const doctorWith = (n) => ({
  appointments: makeAppointments(n, (i) => ({ patient: id(10_000 + i) })),
});

// n = appointments on the doctor.
scale("booking slots, one day", (n) => {
  const doctor = doctorWith(n);
  return () => daySlots(doctor, TODAY);
});

scale("booking check", (n) => {
  const doctor = doctorWith(n);
  const now = new Date(`${TODAY}T06:00:00Z`);
  return () => checkBookable(doctor, TODAY, "09:00", { now });
});

// A Mongoose query that is already answered, however it's chained.
const answered = (result) => {
  const query = {
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  for (const step of ["populate", "select", "sort", "limit", "lean"]) query[step] = () => query;
  return query;
};

const makeReports = (count) =>
  Array.from({ length: count }, (_, i) => ({
    _id: id(2_000_000 + i),
    createdAt: new Date(Date.UTC(2026, i % 12, 1 + (i % 28))),
    status: "ready",
    filename: `report-${i}.pdf`,
    uploadedBy: "patient",
    summary: { title: `Report ${i}`, values: [{ flag: "low" }, { flag: "normal" }] },
  }));

// n = appointments on the patient, half of them with shared notes. The
// controller loads at most 200 reports.
scale(
  "patient timeline",
  (n) => {
    const doctor = { _id: id(1), firstname: "Gregory", lastname: "House", specialization: "Diagnostics" };
    const patient = {
      _id: id(10_000),
      firstname: "Ana",
      lastname: "Lee",
      appointments: makeAppointments(n, () => ({ doctor })),
    };
    const reports = makeReports(200);
    const notes = patient.appointments
      .filter((_, i) => i % 2 === 0)
      .map((a) => ({ appointmentId: a.appointmentId, status: "shared" }));
    return async () => {
      Patient.findById = () => answered(patient);
      LabReport.find = () => answered(reports);
      VisitNote.find = () => answered(notes);
      let body;
      const res = {
        // The controller turns its own errors into a 500. Stop there instead
        // of quietly timing the error path.
        status(code) {
          if (code !== 200) throw new Error(`Expected status 200, got ${code}`);
          return res;
        },
        send(value) {
          body = value;
          return res;
        },
      };
      await getTimeline({ user: { id: String(id(10_000)), role: "patient" }, query: {} }, res);
      if (body.events.length !== n + 200) throw new Error("Timeline is missing events");
      return body;
    };
  },
  { sizes: [250, 500, 1000, 2000] }
);

await run();
