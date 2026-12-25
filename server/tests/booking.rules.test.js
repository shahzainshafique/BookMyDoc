const mongoose = require("mongoose");
const h = require("./helpers");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => jest.restoreAllMocks());

const Doctor = () => mongoose.model("Doctor");
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map((dayOfWeek) => ({
  dayOfWeek,
  startTime: "09:00",
  endTime: "17:00",
}));

const nextMonday = (weeks = 1) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() !== 1);
  d.setUTCDate(d.getUTCDate() + 7 * (weeks - 1));
  return d.toISOString().slice(0, 10);
};
const pastDay = () => new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);

// A doctor working Mon-Fri 09:00-17:00, and a signed-in patient.
const setup = async () => {
  const doc = await h.signUpAndLoginDoctor();
  await Doctor().updateOne({ _id: doc.doctor._id }, { availableSlots: WEEKDAYS });
  const pat = await h.signUpAndLoginPatient();
  return { doc, pat };
};

const book = (token, doctorId, appointmentDate, appointmentTime) =>
  h.api().post("/api/patient/book-appointment").set("Authorization", token)
    .send({ doctorId, appointmentDate, appointmentTime, appointmentLocation: "Clinic" });

describe("patient booking", () => {
  test("books a free slot", async () => {
    const { doc, pat } = await setup();
    await book(pat.token, doc.doctor._id, nextMonday(), "10:00").expect(201);
  });

  test.each([
    ["outside hours", () => [nextMonday(), "08:30"], "Pick a time within the doctor's working hours"],
    ["a Sunday", () => [new Date(new Date(`${nextMonday()}T00:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10), "10:00"], null],
    ["in the past", () => [pastDay(), "10:00"], "That date has already passed"],
    ["an impossible date", () => ["2027-02-30", "10:00"], "Invalid date or time"],
    ["an off-grid time", () => [nextMonday(), "10:15"], "Invalid date or time"],
  ])("rejects %s", async (_, input, message) => {
    const { doc, pat } = await setup();
    const [day, time] = input();
    const res = await book(pat.token, doc.doctor._id, day, time).expect(400);
    if (message) expect(res.body.error).toBe(message);
  });

  test("rejects a taken slot", async () => {
    const { doc, pat } = await setup();
    await book(pat.token, doc.doctor._id, nextMonday(), "10:00").expect(201);
    const res = await book(pat.token, doc.doctor._id, nextMonday(), "10:00").expect(400);
    expect(res.body.error).toBe("That time is already booked");
  });
});

describe("patient rescheduling", () => {
  const reschedule = (token, body) =>
    h.api().post("/api/patient/update-appointment").set("Authorization", token).send(body);

  test("can move into its own slot or a free one, not a taken one or outside hours", async () => {
    const { doc, pat } = await setup();
    await book(pat.token, doc.doctor._id, nextMonday(), "10:00").expect(201);
    await book(pat.token, doc.doctor._id, nextMonday(), "11:00").expect(201);
    const appts = (await Doctor().findById(doc.doctor._id)).appointments;
    const first = appts.find((a) => a.appointmentTime === "10:00").appointmentId;
    const base = { appointmentId: first, doctorId: doc.doctor._id };

    await reschedule(pat.token, { ...base, newAppointmentDate: nextMonday(), newAppointmentTime: "10:00" }).expect(200);
    let res = await reschedule(pat.token, { ...base, newAppointmentDate: nextMonday(), newAppointmentTime: "11:00" }).expect(400);
    expect(res.body.error).toBe("That time is already booked");
    res = await reschedule(pat.token, { ...base, newAppointmentDate: nextMonday(), newAppointmentTime: "18:00" }).expect(400);
    expect(res.body.error).toBe("Pick a time within the doctor's working hours");
    await reschedule(pat.token, { ...base, newAppointmentDate: nextMonday(2), newAppointmentTime: "16:30" }).expect(200);
  });
});

describe("doctor booking and rescheduling", () => {
  test("creating a walk-in appointment follows the same rules", async () => {
    const { doc } = await setup();
    const guest = (await h.api().post("/api/doctor/appointments/create-patient").set("Authorization", doc.token)
      .send({ firstname: "W", lastname: "I", phonenumber: "03001112222" }).expect(200)).body;
    const create = (day, time) => h.api().post("/api/doctor/appointments/create").set("Authorization", doc.token)
      .send({ patientId: guest._id, appointmentDate: day, appointmentTime: time, appointmentLocation: "Clinic" });
    await create(nextMonday(), "09:00").expect(201);
    expect((await create(nextMonday(), "09:00").expect(400)).body.error).toBe("That time is already booked");
    expect((await create(nextMonday(), "17:00").expect(400)).body.error).toBe("Pick a time within the doctor's working hours");
    expect((await create(pastDay(), "09:00").expect(400)).body.error).toBe("That date has already passed");

    const resched = (newDay, newTime) => h.api().post("/api/doctor/update-appointment").set("Authorization", doc.token).send({
      patientId: guest._id, doctorId: doc.doctor._id,
      oldAppointmentDate: nextMonday(), oldAppointmentTime: "09:00",
      newAppointmentDate: newDay, newAppointmentTime: newTime,
    });
    expect((await resched(nextMonday(), "08:00").expect(400)).body.error).toBe("Pick a time within the doctor's working hours");
    await resched(nextMonday(), "09:00").expect(200);
  });

  test("the dashboard's reschedule, which sends the old date as a full timestamp, works", async () => {
    const { doc } = await setup();
    const guest = (await h.api().post("/api/doctor/appointments/create-patient").set("Authorization", doc.token)
      .send({ firstname: "W", lastname: "I", phonenumber: "03001112222" }).expect(200)).body;
    await h.api().post("/api/doctor/appointments/create").set("Authorization", doc.token)
      .send({ patientId: guest._id, appointmentDate: nextMonday(), appointmentTime: "09:00", appointmentLocation: "Clinic" }).expect(201);
    await h.api().post("/api/doctor/update-appointment").set("Authorization", doc.token).send({
      patientId: guest._id, doctorId: doc.doctor._id,
      oldAppointmentDate: `${nextMonday()}T00:00:00.000Z`, oldAppointmentTime: "09:00",
      newAppointmentDate: nextMonday(), newAppointmentTime: "13:00",
    }).expect(200);
    const appt = (await Doctor().findById(doc.doctor._id)).appointments[0];
    expect(appt.appointmentTime).toBe("13:00");
  });
});

describe("review fixes", () => {
  const addGuest = async (token, firstname) =>
    (await h.api().post("/api/doctor/appointments/create-patient").set("Authorization", token)
      .send({ firstname, lastname: "G", phonenumber: "03001112222" }).expect(200)).body;
  const create = (token, patientId, time) =>
    h.api().post("/api/doctor/appointments/create").set("Authorization", token)
      .send({ patientId, appointmentDate: nextMonday(), appointmentTime: time, appointmentLocation: "Clinic" });

  // A cancelled 10:00 and a live 10:00 on the same day, for different patients.
  const cancelledThenRebooked = async () => {
    const { doc } = await setup();
    const a = await addGuest(doc.token, "Ann");
    const b = await addGuest(doc.token, "Ben");
    await create(doc.token, a._id, "10:00").expect(201);
    const Patient = mongoose.model("Patient");
    await Doctor().updateOne({ _id: doc.doctor._id }, { $set: { "appointments.0.appointmentStatus": "cancelled" } });
    await Patient.updateOne({ _id: a._id }, { $set: { "appointments.0.appointmentStatus": "cancelled" } });
    await create(doc.token, b._id, "10:00").expect(201);
    const live = (await Doctor().findById(doc.doctor._id)).appointments.find((x) => x.appointmentStatus !== "cancelled");
    return { doc, a, b, live, Patient };
  };

  const expectMovedOnlyB = async ({ doc, a, b, Patient }, newTime) => {
    const d = await Doctor().findById(doc.doctor._id);
    expect(d.appointments.find((x) => x.patient.equals(a._id)).appointmentStatus).toBe("cancelled");
    expect(d.appointments.find((x) => x.patient.equals(b._id)).appointmentTime).toBe(newTime);
    expect((await Patient.findById(b._id)).appointments[0].appointmentTime).toBe(newTime);
    expect((await Patient.findById(a._id)).appointments[0].appointmentStatus).toBe("cancelled");
  };

  test("doctor reschedule by appointment id moves the live appointment, not the cancelled one", async () => {
    const ctx = await cancelledThenRebooked();
    await h.api().post("/api/doctor/update-appointment").set("Authorization", ctx.doc.token).send({
      appointmentId: ctx.live.appointmentId, patientId: ctx.b._id,
      oldAppointmentDate: `${nextMonday()}T00:00:00.000Z`, oldAppointmentTime: "10:00",
      newAppointmentDate: nextMonday(), newAppointmentTime: "10:00",
    }).expect(200);
    await h.api().post("/api/doctor/update-appointment").set("Authorization", ctx.doc.token).send({
      appointmentId: ctx.live.appointmentId, patientId: ctx.b._id,
      oldAppointmentDate: `${nextMonday()}T00:00:00.000Z`, oldAppointmentTime: "10:00",
      newAppointmentDate: nextMonday(), newAppointmentTime: "14:00",
    }).expect(200);
    await expectMovedOnlyB(ctx, "14:00");
  });

  test("doctor reschedule by date and time skips cancelled appointments", async () => {
    const ctx = await cancelledThenRebooked();
    await h.api().post("/api/doctor/update-appointment").set("Authorization", ctx.doc.token).send({
      patientId: ctx.b._id,
      oldAppointmentDate: nextMonday(), oldAppointmentTime: "10:00",
      newAppointmentDate: nextMonday(), newAppointmentTime: "15:00",
    }).expect(200);
    await expectMovedOnlyB(ctx, "15:00");
  });

  test("an empty week of hours is refused", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    await h.api().post(`/api/doctor/update-doctor-profile/${doctor._id}`).set("Authorization", token)
      .field("availableSlots", "[]").expect(400);
  });
});
