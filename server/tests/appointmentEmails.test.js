const mongoose = require("mongoose");
const h = require("./helpers");
const mailer = require("../lib/mailer");
const notify = require("../lib/notifyAppointment");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(() => {
  h.quietConsole();
  jest.spyOn(mailer, "send").mockResolvedValue();
});
afterEach(() => jest.restoreAllMocks());

const sent = async () => {
  await notify.settled();
  return mailer.send.mock.calls.map(([m]) => m);
};

// Waits out the booking's own emails, then forgets them.
const clearSent = async () => {
  await notify.settled();
  mailer.send.mockClear();
};

const setup = async () => {
  const { token: doctorToken, doctor } = await h.signUpAndLoginDoctor({ email: "house@example.com" });
  const { token: patientToken } = await h.signUpAndLoginPatient({ email: "ana@example.com" });
  return { doctorToken, doctor, patientToken };
};

const book = (token, doctorId, day = 4) =>
  h.api().post("/api/patient/book-appointment").set("Authorization", token)
    .send({ doctorId, appointmentDate: h.futureDate(day), appointmentTime: "10:00", appointmentLocation: "Clinic" })
    .expect(201);

test("booking emails the patient and the doctor", async () => {
  const { doctor, patientToken } = await setup();
  await book(patientToken, doctor._id);
  const mails = await sent();
  expect(mails.map((m) => m.to).sort()).toEqual(["ana@example.com", "house@example.com"]);
  expect(mails.find((m) => m.to === "ana@example.com").subject).toMatch(/^Booked: Dr\. Gregory House, /);
  expect(mails.find((m) => m.to === "house@example.com").subject).toMatch(/^New appointment: Ana Lee, /);
});

test("a patient cancelling emails both, worded as the patient's doing", async () => {
  const { doctor, patientToken } = await setup();
  const { appointmentId } = (await book(patientToken, doctor._id)).body.appointment;
  await clearSent();
  await h.api().post("/api/patient/cancel-appointment").set("Authorization", patientToken)
    .send({ appointmentId, doctorId: doctor._id }).expect(200);
  const mails = await sent();
  expect(mails).toHaveLength(2);
  expect(mails.find((m) => m.to === "house@example.com").text).toMatch(/^Ana Lee cancelled their visit on /);
});

test("a doctor moving a visit tells the patient the old and new time", async () => {
  const { doctor, doctorToken, patientToken } = await setup();
  const { appointmentId } = (await book(patientToken, doctor._id)).body.appointment;
  const patientId = (await mongoose.model("Patient").findOne({ email: "ana@example.com" }))._id;
  await clearSent();
  await h.api().post("/api/doctor/update-appointment").set("Authorization", doctorToken)
    .send({ appointmentId, patientId, newAppointmentDate: h.futureDate(6), newAppointmentTime: "11:30" }).expect(200);
  const toPatient = (await sent()).find((m) => m.to === "ana@example.com");
  expect(toPatient.subject).toMatch(/^Moved: Dr\. Gregory House, now .*, 11:30$/);
  expect(toPatient.text).toMatch(/^Dr\. Gregory House moved your visit from .* at 10:00 to .* at 11:30\./);
});

test("a doctor cancelling emails the patient", async () => {
  const { doctor, doctorToken, patientToken } = await setup();
  const { appointmentId } = (await book(patientToken, doctor._id)).body.appointment;
  const patientId = (await mongoose.model("Patient").findOne({ email: "ana@example.com" }))._id;
  await clearSent();
  await h.api().post("/api/doctor/cancel-appointment").set("Authorization", doctorToken)
    .send({ appointmentId, patientId }).expect(200);
  expect((await sent()).find((m) => m.to === "ana@example.com").text).toMatch(/^Dr\. Gregory House cancelled your visit on /);
});

test("a walk-in with no email gets nothing; the doctor still does", async () => {
  const { doctor, doctorToken } = await setup();
  const walkIn = (await h.api().post("/api/doctor/appointments/create-patient").set("Authorization", doctorToken)
    .send({ firstname: "Walt", lastname: "Inn", phonenumber: "03001112233" }).expect(200)).body;
  await h.api().post("/api/doctor/appointments/create").set("Authorization", doctorToken)
    .send({ doctorId: doctor._id, patientId: walkIn._id, appointmentDate: h.futureDate(3), appointmentTime: "09:00", appointmentLocation: "Clinic" })
    .expect(201);
  const mails = await sent();
  expect(mails.map((m) => m.to)).toEqual(["house@example.com"]);
  expect(mails[0].text).toMatch(/^You booked Walt Inn in on /);
});

test("demo accounts get no email; the email is logged instead", async () => {
  const { doctor, patientToken } = await setup();
  await mongoose.model("Doctor").updateOne({ _id: doctor._id }, { isDemo: true });
  await mongoose.model("Patient").updateOne({ email: "ana@example.com" }, { isDemo: true });
  await book(patientToken, doctor._id);
  expect(await sent()).toEqual([]);
  expect(console.log).toHaveBeenCalledWith(expect.stringMatching(/^\[email not sent: demo account\] to patient: Booked: Dr\. Gregory House/));
});

test("a failing mail server doesn't fail the booking", async () => {
  const { doctor, patientToken } = await setup();
  mailer.send.mockRejectedValue(new Error("SMTP down"));
  await book(patientToken, doctor._id);
  await notify.settled();
  expect(console.error).toHaveBeenCalledWith("Couldn't send appointment email:", "SMTP down");
});
