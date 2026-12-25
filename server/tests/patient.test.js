const Doctor = require("../models/Doctors.model");
const Patient = require("../models/Patients.model");
const h = require("./helpers");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => jest.restoreAllMocks());

const book = (token, body) =>
  h
    .api()
    .post("/api/patient/book-appointment")
    .set("Authorization", token)
    .send({ appointmentTime: "09:00", ...body });

describe("browsing doctors", () => {
  test("lists doctors with public fields only", async () => {
    await h.signUpAndLoginDoctor();
    const { token } = await h.signUpAndLoginPatient();
    const res = await h.api().get("/api/patient/doctors").set("Authorization", token).expect(200);
    expect(res.body).toHaveLength(1);
    expect(Object.keys(res.body[0]).sort()).toEqual(
      ["_id", "availableSlots", "firstname", "lastname", "specialization"].sort()
    );
  });

  test("searches by name or specialization, case-insensitively", async () => {
    await h.signUpAndLoginDoctor();
    await h.signUpAndLoginDoctor({
      email: "wilson@example.com",
      firstname: "James",
      lastname: "Wilson",
      specialization: "Oncology",
    });
    const { token } = await h.signUpAndLoginPatient();
    const search = (q) =>
      h.api().get(`/api/patient/doctors?search=${encodeURIComponent(q)}`).set("Authorization", token);

    expect((await search("onco").expect(200)).body.map((d) => d.lastname)).toEqual(["Wilson"]);
    expect((await search("HOUSE").expect(200)).body.map((d) => d.lastname)).toEqual(["House"]);
  });

  test("treats search text literally, not as a pattern", async () => {
    await h.signUpAndLoginDoctor();
    const { token } = await h.signUpAndLoginPatient();
    const res = await h
      .api()
      .get(`/api/patient/doctors?search=${encodeURIComponent(".*")}`)
      .set("Authorization", token)
      .expect(200);
    expect(res.body).toHaveLength(0);
  });

  test("filters by specialization", async () => {
    await h.signUpAndLoginDoctor();
    await h.signUpAndLoginDoctor({ email: "wilson@example.com", specialization: "Oncology" });
    const { token } = await h.signUpAndLoginPatient();
    const res = await h
      .api()
      .get("/api/patient/doctors?specialization=Oncology")
      .set("Authorization", token)
      .expect(200);
    expect(res.body).toHaveLength(1);
  });
});

describe("booking", () => {
  test("books for the logged-in patient, whatever patientId is sent", async () => {
    const { doctor } = await h.signUpAndLoginDoctor();
    const { token, patient } = await h.signUpAndLoginPatient();
    const other = await Patient.create({
      firstname: "Other",
      lastname: "Person",
      phonenumber: "03009999999",
      isGuest: true,
    });

    const res = await book(token, {
      doctorId: doctor._id,
      patientId: other._id,
      appointmentDate: h.futureDate(),
    }).expect(201);
    expect(res.body.appointment.appointmentLocation).toBe("Clinic");

    expect((await Patient.findById(patient._id)).appointments).toHaveLength(1);
    expect((await Patient.findById(other._id)).appointments).toHaveLength(0);
    const d = await Doctor.findById(doctor._id);
    expect(d.appointments[0].patient.toString()).toBe(patient._id);
  });

  test("validates the doctor, date and time", async () => {
    const { token } = await h.signUpAndLoginPatient();
    await book(token, { doctorId: "bad", appointmentDate: h.futureDate() }).expect(400);
    await book(token, { doctorId: "64b000000000000000000009" }).expect(400);
  });

  test("refuses a slot that is already taken, but allows it once cancelled", async () => {
    const { doctor } = await h.signUpAndLoginDoctor();
    const first = await h.signUpAndLoginPatient();
    const second = await h.signUpAndLoginPatient({ email: "ben@example.com" });
    const date = h.futureDate();

    const { appointmentId } = (
      await book(first.token, { doctorId: doctor._id, appointmentDate: date }).expect(201)
    ).body.appointment;
    await book(second.token, { doctorId: doctor._id, appointmentDate: date }).expect(400);

    await h
      .api()
      .post("/api/patient/cancel-appointment")
      .set("Authorization", first.token)
      .send({ appointmentId, doctorId: doctor._id })
      .expect(200);
    await book(second.token, { doctorId: doctor._id, appointmentDate: date }).expect(201);
  });
});

describe("my appointments", () => {
  test("lists newest first with doctor details", async () => {
    const { doctor } = await h.signUpAndLoginDoctor();
    const { token } = await h.signUpAndLoginPatient();
    await book(token, { doctorId: doctor._id, appointmentDate: h.futureDate(2) }).expect(201);
    await book(token, { doctorId: doctor._id, appointmentDate: h.futureDate(9) }).expect(201);

    const res = await h.api().get("/api/patient/get-appointments").set("Authorization", token).expect(200);
    const { appointments } = res.body;
    expect(appointments).toHaveLength(2);
    expect(new Date(appointments[0].appointmentDate) > new Date(appointments[1].appointmentDate)).toBe(true);
    expect(appointments[0].doctor.lastname).toBe("House");
    expect(appointments[0].doctor.password).toBeUndefined();
    expect(appointments[0].doctor.email).toBeUndefined();
  });
});

describe("cancelling", () => {
  test("cancels on both records and charges by notice given", async () => {
    const { doctor } = await h.signUpAndLoginDoctor();
    const { token, patient } = await h.signUpAndLoginPatient();
    const { appointmentId } = (
      await book(token, { doctorId: doctor._id, appointmentDate: h.futureDate(7) }).expect(201)
    ).body.appointment;

    const res = await h
      .api()
      .post("/api/patient/cancel-appointment")
      .set("Authorization", token)
      .send({ appointmentId, doctorId: doctor._id })
      .expect(200);
    expect(res.body.cancellationFee).toBe(10);
    expect((await Patient.findById(patient._id)).appointments[0].appointmentStatus).toBe("cancelled");
    expect((await Doctor.findById(doctor._id)).appointments[0].appointmentStatus).toBe("cancelled");
  });

  test("cannot cancel another patient's appointment", async () => {
    const { doctor } = await h.signUpAndLoginDoctor();
    const owner = await h.signUpAndLoginPatient();
    const intruder = await h.signUpAndLoginPatient({ email: "ben@example.com" });
    const { appointmentId } = (
      await book(owner.token, { doctorId: doctor._id, appointmentDate: h.futureDate() }).expect(201)
    ).body.appointment;

    await h
      .api()
      .post("/api/patient/cancel-appointment")
      .set("Authorization", intruder.token)
      .send({ appointmentId, doctorId: doctor._id })
      .expect(500);
    expect((await Doctor.findById(doctor._id)).appointments[0].appointmentStatus).toBe("pending");
  });
});

describe("rescheduling", () => {
  test("moves the appointment on both records", async () => {
    const { doctor } = await h.signUpAndLoginDoctor();
    const { token, patient } = await h.signUpAndLoginPatient();
    const { appointmentId } = (
      await book(token, { doctorId: doctor._id, appointmentDate: h.futureDate(3) }).expect(201)
    ).body.appointment;
    const newDate = h.futureDate(8);

    await h
      .api()
      .post("/api/patient/update-appointment")
      .set("Authorization", token)
      .send({ appointmentId, doctorId: doctor._id, newAppointmentDate: newDate, newAppointmentTime: "14:00" })
      .expect(200);

    for (const record of [await Patient.findById(patient._id), await Doctor.findById(doctor._id)]) {
      const appt = record.appointments[0];
      expect(appt.appointmentStatus).toBe("rescheduled");
      expect(appt.appointmentTime).toBe("14:00");
      expect(appt.appointmentDate.toISOString().split("T")[0]).toBe(newDate);
    }
  });

  test("refuses a new slot the doctor already has booked", async () => {
    const { doctor } = await h.signUpAndLoginDoctor();
    const first = await h.signUpAndLoginPatient();
    const second = await h.signUpAndLoginPatient({ email: "ben@example.com" });
    const taken = h.futureDate(5);
    await book(first.token, { doctorId: doctor._id, appointmentDate: taken }).expect(201);
    const { appointmentId } = (
      await book(second.token, { doctorId: doctor._id, appointmentDate: h.futureDate(3) }).expect(201)
    ).body.appointment;

    await h
      .api()
      .post("/api/patient/update-appointment")
      .set("Authorization", second.token)
      .send({ appointmentId, doctorId: doctor._id, newAppointmentDate: taken, newAppointmentTime: "09:00" })
      .expect(400);
  });

  test("cannot reschedule another patient's appointment", async () => {
    const { doctor } = await h.signUpAndLoginDoctor();
    const owner = await h.signUpAndLoginPatient();
    const intruder = await h.signUpAndLoginPatient({ email: "ben@example.com" });
    const { appointmentId } = (
      await book(owner.token, { doctorId: doctor._id, appointmentDate: h.futureDate(3) }).expect(201)
    ).body.appointment;

    await h
      .api()
      .post("/api/patient/update-appointment")
      .set("Authorization", intruder.token)
      .send({ appointmentId, doctorId: doctor._id, newAppointmentDate: h.futureDate(9), newAppointmentTime: "15:00" })
      .expect(500);
    expect((await Doctor.findById(doctor._id)).appointments[0].appointmentTime).toBe("09:00");
  });
});
