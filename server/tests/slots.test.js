const mongoose = require("mongoose");
const h = require("./helpers");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => jest.restoreAllMocks());

// Next Monday after today, so legacy hours (Mon-Fri) apply.
const nextMonday = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() !== 1);
  return d.toISOString().slice(0, 10);
};

const bookDirect = (doctorId, day, time) =>
  mongoose.model("Doctor").updateOne({ _id: doctorId }, {
    $push: { appointments: { appointmentId: "x1", patient: new mongoose.Types.ObjectId(), appointmentDate: new Date(`${day}T00:00:00Z`), appointmentTime: time, appointmentLocation: "Clinic" } },
  });

test("a patient sees a doctor's day, with booked times taken", async () => {
  const { doctor } = await h.signUpAndLoginDoctor();
  // No hours set, like accounts from before working hours: Mon-Fri 09:00-17:00.
  await mongoose.model("Doctor").updateOne({ _id: doctor._id }, { availableSlots: [] });
  const { token } = await h.signUpAndLoginPatient();
  const day = nextMonday();
  await bookDirect(doctor._id, day, "10:00");
  const res = await h.api().get(`/api/patient/doctors/${doctor._id}/slots?date=${day}`).set("Authorization", token).expect(200);
  expect(res.body.date).toBe(day);
  expect(res.body.slots).toHaveLength(16);
  expect(res.body.slots.find((s) => s.time === "10:00").available).toBe(false);
  expect(res.body.slots.find((s) => s.time === "10:30").available).toBe(true);

  const ignoring = await h.api().get(`/api/patient/doctors/${doctor._id}/slots?date=${day}&ignore=x1`).set("Authorization", token).expect(200);
  expect(ignoring.body.slots.find((s) => s.time === "10:00").available).toBe(true);
});

test("a doctor sees their own day", async () => {
  const { token, doctor } = await h.signUpAndLoginDoctor();
  const day = nextMonday();
  await bookDirect(doctor._id, day, "09:30");
  const res = await h.api().get(`/api/doctor/slots?date=${day}`).set("Authorization", token).expect(200);
  expect(res.body.slots.find((s) => s.time === "09:30").available).toBe(false);
});

test("bad input and unknown doctors", async () => {
  const { doctor } = await h.signUpAndLoginDoctor();
  const { token } = await h.signUpAndLoginPatient();
  await h.api().get(`/api/patient/doctors/${doctor._id}/slots?date=2027-02-30`).set("Authorization", token).expect(400);
  await h.api().get(`/api/patient/doctors/nope/slots?date=${nextMonday()}`).set("Authorization", token).expect(400);
  await h.api().get(`/api/patient/doctors/${new mongoose.Types.ObjectId()}/slots?date=${nextMonday()}`).set("Authorization", token).expect(404);
  await h.api().get(`/api/patient/doctors/${doctor._id}/slots?date=${nextMonday()}`).expect(401);
});
