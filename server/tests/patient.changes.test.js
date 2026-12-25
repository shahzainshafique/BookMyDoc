const mongoose = require("mongoose");
const h = require("./helpers");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => jest.restoreAllMocks());

const Doctor = () => mongoose.model("Doctor");

const setup = async () => {
  const { doctor } = await h.signUpAndLoginDoctor();
  const { token } = await h.signUpAndLoginPatient();
  const { appointmentId } = (
    await h.api().post("/api/patient/book-appointment").set("Authorization", token)
      .send({ doctorId: doctor._id, appointmentDate: h.futureDate(4), appointmentTime: "10:00", appointmentLocation: "Clinic" })
      .expect(201)
  ).body.appointment;
  return { doctor, token, appointmentId };
};
const cancel = (token, body) => h.api().post("/api/patient/cancel-appointment").set("Authorization", token).send(body);
const reschedule = (token, body) => h.api().post("/api/patient/update-appointment").set("Authorization", token).send(body);

test("cancelling twice is refused, not repeated", async () => {
  const { doctor, token, appointmentId } = await setup();
  await cancel(token, { appointmentId, doctorId: doctor._id }).expect(200);
  const res = await cancel(token, { appointmentId, doctorId: doctor._id }).expect(409);
  expect(res.body.error).toBe("This appointment can't be changed any more");
});

test("a cancelled appointment can't be brought back by rescheduling it", async () => {
  const { doctor, token, appointmentId } = await setup();
  await cancel(token, { appointmentId, doctorId: doctor._id }).expect(200);
  const res = await reschedule(token, {
    appointmentId, doctorId: doctor._id, newAppointmentDate: h.futureDate(6), newAppointmentTime: "11:00",
  }).expect(409);
  expect(res.body.error).toBe("This appointment can't be changed any more");
  expect((await Doctor().findById(doctor._id)).appointments[0].appointmentStatus).toBe("cancelled");
});

test("unknown appointments are a 404 and missing details a 400", async () => {
  const { doctor, token } = await setup();
  expect((await cancel(token, { appointmentId: "nope", doctorId: doctor._id }).expect(404)).body.error).toBe("Appointment not found");
  expect((await cancel(token, { doctorId: doctor._id }).expect(400)).body.error).toBe("Missing or invalid appointment details");
  expect((await reschedule(token, { appointmentId: "x", doctorId: "bad" }).expect(400)).body.error).toBe("Missing or invalid appointment details");
  await reschedule(token, { appointmentId: "nope", doctorId: doctor._id, newAppointmentDate: h.futureDate(6), newAppointmentTime: "11:00" }).expect(404);
});

test("rescheduling a rescheduled appointment to its own time is fine", async () => {
  const { doctor, token, appointmentId } = await setup();
  const body = { appointmentId, doctorId: doctor._id, newAppointmentDate: h.futureDate(6), newAppointmentTime: "11:00" };
  await reschedule(token, body).expect(200);
  await reschedule(token, body).expect(200);
});
