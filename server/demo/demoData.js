const crypto = require("crypto");
const mongoose = require("mongoose");

const DEMO_DOCTOR_EMAIL = "demo.doctor@bookmydoc.dev";
const DEMO_PATIENT_EMAIL = "demo.patient@bookmydoc.dev";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS = DAYS.slice(1, 6);
const TIMES = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "12:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
];

const DOCTORS = [
  // The demo doctor works every day, so "today" always has appointments.
  { firstname: "Sarah", lastname: "Mitchell", specialization: "Cardiology", email: DEMO_DOCTOR_EMAIL, days: DAYS },
  { firstname: "James", lastname: "Okafor", specialization: "Dermatology", days: WEEKDAYS },
  { firstname: "Priya", lastname: "Raman", specialization: "Pediatrics", days: WEEKDAYS },
  { firstname: "Daniel", lastname: "Kowalski", specialization: "Orthopedics", days: DAYS.slice(2, 7) },
  { firstname: "Aisha", lastname: "Khan", specialization: "Neurology", days: WEEKDAYS },
  { firstname: "Marco", lastname: "Bianchi", specialization: "General Practice", days: WEEKDAYS },
  { firstname: "Emily", lastname: "Chen", specialization: "Ophthalmology", days: WEEKDAYS },
  { firstname: "Omar", lastname: "Haddad", specialization: "Nutrition", days: WEEKDAYS },
];

const PATIENTS = [
  { firstname: "Alex", lastname: "Morgan", email: DEMO_PATIENT_EMAIL },
  { firstname: "Hannah", lastname: "Schmidt" },
  { firstname: "Bilal", lastname: "Ahmed" },
  { firstname: "Grace", lastname: "Nakamura" },
  { firstname: "Lucas", lastname: "Fernandes" },
  { firstname: "Zara", lastname: "Hussain" },
  { firstname: "Noah", lastname: "Williams" },
  { firstname: "Mei", lastname: "Lin" },
  { firstname: "Samuel", lastname: "Adeyemi" },
  { firstname: "Olivia", lastname: "Novak" },
];

const DAY_MS = 24 * 60 * 60 * 1000;

// Demo accounts keep the same ids across resets, so a visitor's sign-in
// stays valid after the nightly reset.
const demoId = (prefix, i) =>
  new mongoose.Types.ObjectId(prefix + i.toString(16).padStart(16, "0"));
const randomPassword = () => crypto.randomBytes(24).toString("hex");

// Builds the demo doctors and patients, with appointments dated around
// `now`. Dates are UTC midnight of the calendar day, as booking stores them.
const buildDemoData = (now) => {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  const doctors = DOCTORS.map(({ days, ...d }, i) => ({
    _id: demoId("de3000d0", i),
    ...d,
    email: d.email || `${d.firstname}.${d.lastname}@demo.bookmydoc.dev`.toLowerCase(),
    password: randomPassword(),
    isDemo: true,
    isVerified: true,
    availableSlots: days.map((dayOfWeek) => ({ dayOfWeek, startTime: "09:00", endTime: "17:00" })),
    appointments: [],
  }));

  const patients = PATIENTS.map((p, i) => ({
    _id: demoId("de3000fa", i),
    ...p,
    email: p.email || `${p.firstname}.${p.lastname}@demo.bookmydoc.dev`.toLowerCase(),
    phonenumber: `0300${String(1000000 + i * 734251).slice(0, 7)}`,
    password: randomPassword(),
    isDemo: true,
    appointments: [],
  }));

  const used = new Set();
  const worksOn = (doctor, date) =>
    doctor.availableSlots.some((s) => s.dayOfWeek === DAYS[new Date(date).getUTCDay()]);

  // Finds the first working day from `offset` (moving by `step`) with a
  // free time for this doctor, and books it on both sides.
  const book = (doctor, patient, offset, step, status, preferredTime) => {
    for (let o = offset; Math.abs(o) < 60; o += step) {
      const date = today + o * DAY_MS;
      if (!worksOn(doctor, date)) continue;
      const order = preferredTime ? [preferredTime, ...TIMES] : TIMES;
      const time = order.find((t) => !used.has(`${doctor._id}|${date}|${t}`));
      if (!time) continue;
      used.add(`${doctor._id}|${date}|${time}`);
      const shared = {
        appointmentId: crypto.randomUUID(),
        appointmentDate: new Date(date),
        appointmentTime: time,
        appointmentLocation: "Clinic",
        appointmentStatus: status,
      };
      doctor.appointments.push({ ...shared, patient: patient._id });
      patient.appointments.push({ ...shared, doctor: doctor._id });
      return;
    }
    throw new Error(`No free slot for ${doctor.email}`);
  };

  const [demoDoctor, ...otherDoctors] = doctors;
  const [demoPatient, ...otherPatients] = patients;
  const cycle = (list, i) => list[i % list.length];

  // Demo doctor: 4 today, 6 over the next two weeks, 10 in the past month.
  // The 16:00 visit is with the demo patient, so a visitor can open both
  // demos and join the same video visit from each side.
  ["09:30", "11:00", "14:00", "16:00"].forEach((t, i) =>
    book(demoDoctor, i === 3 ? demoPatient : cycle(otherPatients, i), 0, 1, "pending", t)
  );
  for (let i = 0; i < 6; i++) book(demoDoctor, cycle(otherPatients, i + 4), 1 + i * 2, 1, "pending");
  for (let i = 0; i < 10; i++) {
    const patient = i === 0 ? demoPatient : cycle(otherPatients, i);
    book(demoDoctor, patient, -2 - i * 3, -1, i % 5 === 4 ? "cancelled" : "completed");
  }

  // Demo patient: 2 upcoming and 2 more past visits, with other doctors.
  book(otherDoctors[0], demoPatient, 3, 1, "pending");
  book(otherDoctors[1], demoPatient, 9, 1, "pending");
  book(otherDoctors[2], demoPatient, -12, -1, "completed");
  book(otherDoctors[3], demoPatient, -25, -1, "completed");

  // Everyone else: a few upcoming and past appointments each.
  otherDoctors.forEach((doctor, d) => {
    for (let i = 0; i < 2; i++) book(doctor, cycle(otherPatients, d + i), 1 + i * 4 + d, 1, "pending");
    for (let i = 0; i < 3; i++) book(doctor, cycle(otherPatients, d + i + 3), -1 - i * 6 - d, -1, "completed");
  });

  return { doctors, patients };
};

module.exports = { buildDemoData, DEMO_DOCTOR_EMAIL, DEMO_PATIENT_EMAIL };
