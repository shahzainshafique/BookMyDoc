// Speed checks for the endpoints that load and loop over every appointment.
// Run with `npm run bench`.
import { scale, run } from "benchguard";
import {
  Doctor,
  Patient,
  TODAY,
  doctorController,
  id,
  makeAppointments,
  makeDoctor,
  makePatient,
  patientController,
  request,
} from "./fixtures.mjs";

const doctorUser = { id: id(1).toString(), role: "doctor" };
const patientUser = { id: id(10_000).toString(), role: "patient" };

// n = appointments on the doctor.
scale("doctor dashboard stats", (n) =>
  request(Doctor, "findById", makeDoctor(n), doctorController.getDoctorStats, {
    user: doctorUser,
    query: { date: TODAY },
  })
);

// Smaller sizes: sorting everything is slow enough that 4,000 rows would leave
// too few samples to trust.
scale(
  "doctor appointments, all",
  (n) =>
    request(Doctor, "findById", makeDoctor(n), doctorController.fetchDoctorAppointments, {
      user: doctorUser,
    }),
  { sizes: [125, 250, 500, 1000] }
);

scale("doctor appointments, one day", (n) =>
  request(Doctor, "findById", makeDoctor(n), doctorController.fetchDoctorAppointments, {
    user: doctorUser,
    query: { date: TODAY },
  })
);

// n = patients of the doctor, each with four appointments across two doctors.
scale(
  "doctor patient list",
  (n) => {
    const patients = Array.from({ length: n }, (_, i) =>
      makePatient(i, makeAppointments(4, (j) => ({ doctor: id(1 + (j % 2)) })))
    );
    return request(Patient, "find", patients, doctorController.getPatientsByDoc, {
      user: doctorUser,
    });
  },
  { sizes: [125, 250, 500, 1000] }
);

// n = appointments on the patient.
scale(
  "patient appointments",
  (n) => {
    const patient = makePatient(0, makeAppointments(n, (i) => ({ doctor: id(1 + (i % 5)) })));
    return request(Patient, "findById", patient, patientController.getPatientAppointments, {
      user: patientUser,
    });
  },
  { sizes: [125, 250, 500, 1000] }
);

await run();
