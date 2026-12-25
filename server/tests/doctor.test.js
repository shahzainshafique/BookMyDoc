const fs = require("fs");
const os = require("os");
const path = require("path");
const mongoose = require("mongoose");
const Doctor = require("../models/Doctors.model");
const Patient = require("../models/Patients.model");
const h = require("./helpers");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => jest.restoreAllMocks());

const OTHER_DOCTOR_ID = "64b000000000000000000009";

const addGuest = (token, overrides = {}) =>
  h
    .api()
    .post("/api/doctor/appointments/create-patient")
    .set("Authorization", token)
    .send({ firstname: "Walk", lastname: "In", phonenumber: "03000000000", ...overrides });

const createAppointment = (token, body) =>
  h
    .api()
    .post("/api/doctor/appointments/create")
    .set("Authorization", token)
    .send({ appointmentTime: "10:00", appointmentLocation: "Clinic", ...body });

describe("guest patients", () => {
  test("a doctor can add a guest patient, who never gets a password", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    const res = await addGuest(token, { password: "set-by-doctor", isGuest: false }).expect(200);
    expect(res.body.isGuest).toBe(true);
    const stored = await Patient.findById(res.body._id);
    expect(stored.password).toBeUndefined();
  });

  test("rejects a guest without required fields", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    await h
      .api()
      .post("/api/doctor/appointments/create-patient")
      .set("Authorization", token)
      .send({ firstname: "Only" })
      .expect(400);
  });
});

describe("doctor accounts", () => {
  test("several doctors with no appointments can sign up", async () => {
    await h.signUpAndLoginDoctor();
    await h.signUpAndLoginDoctor({ email: "wilson@example.com" });
    expect(await Doctor.countDocuments()).toBe(2);
  });

  test("an appointment id cannot be reused across doctors", async () => {
    const appt = {
      appointmentId: "same-id",
      appointmentDate: new Date(),
      appointmentTime: "10:00",
      appointmentLocation: "Clinic",
    };
    await Doctor.create({ ...h.doctorData(), appointments: [appt] });
    await expect(
      Doctor.create({ ...h.doctorData({ email: "wilson@example.com" }), appointments: [appt] })
    ).rejects.toMatchObject({ code: 11000 });
  });
});

describe("appointments", () => {
  test("creates an appointment on both the doctor and the patient", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const guest = (await addGuest(token).expect(200)).body;
    const date = h.futureDate();

    const res = await createAppointment(token, { patientId: guest._id, appointmentDate: date }).expect(201);
    const { appointmentId } = res.body.appointment;

    const storedDoctor = await Doctor.findById(doctor._id);
    const storedPatient = await Patient.findById(guest._id);
    expect(storedDoctor.appointments.map((a) => a.appointmentId)).toEqual([appointmentId]);
    expect(storedPatient.appointments.map((a) => a.appointmentId)).toEqual([appointmentId]);
  });

  test("refuses a double booking for the same slot", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    const guest = (await addGuest(token).expect(200)).body;
    const date = h.futureDate();
    await createAppointment(token, { patientId: guest._id, appointmentDate: date }).expect(201);
    const res = await createAppointment(token, { patientId: guest._id, appointmentDate: date }).expect(400);
    expect(res.body.error).toBe("That time is already booked");
  });

  test("rejects an unknown or invalid patient", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    await createAppointment(token, { patientId: "nope", appointmentDate: h.futureDate() }).expect(400);
    await createAppointment(token, {
      patientId: "64b0000000000000000000aa",
      appointmentDate: h.futureDate(),
    }).expect(404);
  });

  test("cannot create an appointment for another doctor", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    const guest = (await addGuest(token).expect(200)).body;
    await createAppointment(token, {
      doctorId: OTHER_DOCTOR_ID,
      patientId: guest._id,
      appointmentDate: h.futureDate(),
    }).expect(403);
  });

  test("lists the doctor's appointments with safe patient fields only", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const guest = (await addGuest(token, { email: "walk@example.com" }).expect(200)).body;
    await createAppointment(token, { patientId: guest._id, appointmentDate: h.futureDate() }).expect(201);

    const res = await h
      .api()
      .get(`/api/doctor/appointments/${doctor._id}`)
      .set("Authorization", token)
      .expect(200);
    expect(res.body.appointments).toHaveLength(1);
    const patient = res.body.appointments[0].patient;
    expect(patient.firstname).toBe("Walk");
    expect(patient.password).toBeUndefined();
    expect(patient.appointments).toBeUndefined();
  });

  test("filters appointments by date", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const guest = (await addGuest(token).expect(200)).body;
    await createAppointment(token, { patientId: guest._id, appointmentDate: h.futureDate(3) }).expect(201);
    await createAppointment(token, { patientId: guest._id, appointmentDate: h.futureDate(5) }).expect(201);

    const res = await h
      .api()
      .get(`/api/doctor/appointments/${doctor._id}?date=${h.futureDate(3)}`)
      .set("Authorization", token)
      .expect(200);
    expect(res.body.appointments).toHaveLength(1);

    await h
      .api()
      .get(`/api/doctor/appointments/${doctor._id}?date=not-a-date`)
      .set("Authorization", token)
      .expect(400);
  });

  test("filters appointments to an inclusive date range", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const guest = (await addGuest(token).expect(200)).body;
    for (const days of [2, 3, 5, 6]) {
      await createAppointment(token, { patientId: guest._id, appointmentDate: h.futureDate(days) }).expect(201);
    }

    const res = await h
      .api()
      .get(`/api/doctor/appointments/${doctor._id}?from=${h.futureDate(3)}&to=${h.futureDate(5)}`)
      .set("Authorization", token)
      .expect(200);
    expect(res.body.appointments.map((a) => a.appointmentDate.split("T")[0])).toEqual([
      h.futureDate(3),
      h.futureDate(5),
    ]);
  });

  test("rejects a bad or backwards date range", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const base = `/api/doctor/appointments/${doctor._id}`;
    await h.api().get(`${base}?from=soon&to=${h.futureDate(3)}`).set("Authorization", token).expect(400);
    await h.api().get(`${base}?from=${h.futureDate(3)}`).set("Authorization", token).expect(400);
    await h
      .api()
      .get(`${base}?from=${h.futureDate(5)}&to=${h.futureDate(3)}`)
      .set("Authorization", token)
      .expect(400);
  });

  test("a day with no appointments is an empty list, not a 404", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const res = await h
      .api()
      .get(`/api/doctor/appointments/${doctor._id}?date=${h.futureDate(2)}`)
      .set("Authorization", token)
      .expect(200);
    expect(res.body.appointments).toEqual([]);
  });

  test("orders appointments by date, then time", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const guest = (await addGuest(token).expect(200)).body;
    const day = h.futureDate(3);
    await createAppointment(token, { patientId: guest._id, appointmentDate: h.futureDate(4), appointmentTime: "08:00" }).expect(201);
    await createAppointment(token, { patientId: guest._id, appointmentDate: day, appointmentTime: "15:00" }).expect(201);
    await createAppointment(token, { patientId: guest._id, appointmentDate: day, appointmentTime: "09:30" }).expect(201);

    const res = await h
      .api()
      .get(`/api/doctor/appointments/${doctor._id}`)
      .set("Authorization", token)
      .expect(200);
    expect(res.body.appointments.map((a) => a.appointmentTime)).toEqual(["09:30", "15:00", "08:00"]);
  });

  test("cannot read another doctor's appointments", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    await h
      .api()
      .get(`/api/doctor/appointments/${OTHER_DOCTOR_ID}`)
      .set("Authorization", token)
      .expect(403);
  });

  test("counts the doctor's appointments", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    let res = await h.api().get("/api/doctor/get-appointments-count").set("Authorization", token).expect(200);
    expect(res.body.totalAppointments).toBe(0);

    const guest = (await addGuest(token).expect(200)).body;
    await createAppointment(token, { patientId: guest._id, appointmentDate: h.futureDate(3) }).expect(201);
    await createAppointment(token, { patientId: guest._id, appointmentDate: h.futureDate(4) }).expect(201);
    res = await h.api().get("/api/doctor/get-appointments-count").set("Authorization", token).expect(200);
    expect(res.body.totalAppointments).toBe(2);
  });

  test("lists only this doctor's patients and appointments", async () => {
    const first = await h.signUpAndLoginDoctor();
    const second = await h.signUpAndLoginDoctor({ email: "wilson@example.com" });
    const guest = (await addGuest(first.token).expect(200)).body;
    await createAppointment(first.token, { patientId: guest._id, appointmentDate: h.futureDate(3) }).expect(201);
    await createAppointment(second.token, { patientId: guest._id, appointmentDate: h.futureDate(4) }).expect(201);

    const res = await h
      .api()
      .get(`/api/doctor/get-all-patients/${first.doctor._id}`)
      .set("Authorization", first.token)
      .expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].appointments).toHaveLength(1);
    expect(res.body[0].password).toBeUndefined();
  });

  test("cancels an appointment on both records", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const guest = (await addGuest(token).expect(200)).body;
    const { appointmentId } = (
      await createAppointment(token, { patientId: guest._id, appointmentDate: h.futureDate() }).expect(201)
    ).body.appointment;

    const res = await h
      .api()
      .post("/api/doctor/cancel-appointment")
      .set("Authorization", token)
      .send({ appointmentId, patientId: guest._id, doctorId: doctor._id })
      .expect(200);
    expect(res.body).not.toHaveProperty("cancellationFee");

    const d = await Doctor.findById(doctor._id);
    const p = await Patient.findById(guest._id);
    expect(d.appointments[0].appointmentStatus).toBe("cancelled");
    expect(p.appointments[0].appointmentStatus).toBe("cancelled");

    // A second cancel fails because it is already cancelled.
    await h
      .api()
      .post("/api/doctor/cancel-appointment")
      .set("Authorization", token)
      .send({ appointmentId, patientId: guest._id })
      .expect(400);
  });

  test("cannot cancel through another doctor's id", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    await h
      .api()
      .post("/api/doctor/cancel-appointment")
      .set("Authorization", token)
      .send({ appointmentId: "x", patientId: OTHER_DOCTOR_ID, doctorId: OTHER_DOCTOR_ID })
      .expect(403);
  });

  test("cannot cancel another doctor's appointment", async () => {
    const first = await h.signUpAndLoginDoctor();
    const second = await h.signUpAndLoginDoctor({ email: "wilson@example.com" });
    const guest = (await addGuest(first.token).expect(200)).body;
    const { appointmentId } = (
      await createAppointment(first.token, { patientId: guest._id, appointmentDate: h.futureDate() }).expect(201)
    ).body.appointment;

    await h
      .api()
      .post("/api/doctor/cancel-appointment")
      .set("Authorization", second.token)
      .send({ appointmentId, patientId: guest._id })
      .expect(400);
    const d = await Doctor.findById(first.doctor._id);
    expect(d.appointments[0].appointmentStatus).toBe("pending");
  });

  test("reschedules an appointment on both records", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const guest = (await addGuest(token).expect(200)).body;
    const oldDate = h.futureDate(3);
    await createAppointment(token, { patientId: guest._id, appointmentDate: oldDate }).expect(201);

    const newDate = h.futureDate(6);
    await h
      .api()
      .post("/api/doctor/update-appointment")
      .set("Authorization", token)
      .send({
        patientId: guest._id,
        doctorId: doctor._id,
        oldAppointmentDate: oldDate,
        oldAppointmentTime: "10:00",
        newAppointmentDate: newDate,
        newAppointmentTime: "11:30",
      })
      .expect(200);

    for (const record of [await Doctor.findById(doctor._id), await Patient.findById(guest._id)]) {
      const appt = record.appointments[0];
      expect(appt.appointmentStatus).toBe("rescheduled");
      expect(appt.appointmentTime).toBe("11:30");
      expect(appt.appointmentDate.toISOString().split("T")[0]).toBe(newDate);
    }
  });

  test("cannot reschedule through another doctor's id", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    await h
      .api()
      .post("/api/doctor/update-appointment")
      .set("Authorization", token)
      .send({ doctorId: OTHER_DOCTOR_ID })
      .expect(403);
  });
});

describe("profile and stats", () => {
  test("returns the logged-in doctor's profile without private fields", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    const res = await h.api().get("/api/doctor/me").set("Authorization", token).expect(200);
    expect(res.body.doctor).toMatchObject({
      firstname: "Gregory",
      lastname: "House",
      email: "house@example.com",
      specialization: "Diagnostics",
    });
    expect(res.body.doctor.password).toBeUndefined();
    expect(res.body.doctor.appointments).toBeUndefined();
  });

  test("a patient token cannot read a doctor profile", async () => {
    const { token } = await h.signUpAndLoginPatient();
    await h.api().get("/api/doctor/me").set("Authorization", token).expect(403);
  });

  test("counts patients, today, upcoming and completed, ignoring cancelled", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const ana = (await addGuest(token).expect(200)).body;
    const ben = (await addGuest(token, { firstname: "Ben" }).expect(200)).body;
    const cat = (await addGuest(token, { firstname: "Cat" }).expect(200)).body;
    const today = h.futureDate(0);

    await createAppointment(token, { patientId: ana._id, appointmentDate: today, appointmentTime: "09:00" }).expect(201);
    await createAppointment(token, { patientId: ana._id, appointmentDate: h.futureDate(2) }).expect(201);
    await createAppointment(token, { patientId: ben._id, appointmentDate: h.futureDate(3) }).expect(201);
    const { appointmentId } = (
      await createAppointment(token, { patientId: cat._id, appointmentDate: h.futureDate(4) }).expect(201)
    ).body.appointment;
    await h
      .api()
      .post("/api/doctor/cancel-appointment")
      .set("Authorization", token)
      .send({ appointmentId, patientId: cat._id })
      .expect(200);
    await Doctor.updateOne(
      { _id: doctor._id, "appointments.appointmentTime": "09:00" },
      { $set: { "appointments.$.appointmentStatus": "completed" } }
    );

    const res = await h
      .api()
      .get(`/api/doctor/stats?date=${today}`)
      .set("Authorization", token)
      .expect(200);
    expect(res.body).toEqual({ patients: 2, today: 1, upcoming: 2, completed: 1 });
  });

  test("stats reject a bad date", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    await h.api().get("/api/doctor/stats?date=tomorrow").set("Authorization", token).expect(400);
  });
});

describe("profile update", () => {
  const image = path.join(os.tmpdir(), `bookmydoc-avatar-${process.pid}.png`);
  let before;

  beforeAll(() => {
    // Smallest valid PNG (1x1 transparent pixel).
    fs.writeFileSync(
      image,
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
        "base64"
      )
    );
  });

  afterAll(() => fs.rmSync(image, { force: true }));

  beforeEach(() => {
    before = h.listUploads();
  });

  // Remove any files these tests uploaded.
  afterEach(() => {
    for (const name of h.listUploads()) {
      if (!before.has(name)) fs.unlinkSync(path.join(h.uploadsDir, name));
    }
  });

  test("updates the name without needing an image", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const res = await h
      .api()
      .post(`/api/doctor/update-doctor-profile/${doctor._id}`)
      .set("Authorization", token)
      .field("firstname", "Greg")
      .field("lastname", "Housey")
      .expect(200);
    expect(res.body.doctor).toMatchObject({ firstname: "Greg", lastname: "Housey" });
  });

  test("updates profile fields but never the password, email or appointments", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const original = await Doctor.findById(doctor._id);

    const res = await h
      .api()
      .post(`/api/doctor/update-doctor-profile/${doctor._id}`)
      .set("Authorization", token)
      .field("specialization", "Nephrology")
      .field("password", "hacked")
      .field("email", "evil@example.com")
      .expect(200);
    expect(res.body.doctor.specialization).toBe("Nephrology");
    expect(res.body.doctor.password).toBeUndefined();

    const stored = await Doctor.findById(doctor._id);
    expect(stored.password).toBe(original.password);
    expect(stored.email).toBe("house@example.com");
  });

  const countFiles = () => mongoose.connection.db.collection("files.files").countDocuments();

  test("stores an uploaded image under a server-generated name", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const res = await h
      .api()
      .post(`/api/doctor/update-doctor-profile/${doctor._id}`)
      .set("Authorization", token)
      .attach("image", image, { filename: "../../evil.png", contentType: "image/png" })
      .expect(200);

    const stored = res.body.doctor.profileImage;
    expect(stored).toMatch(/^api\/files\/[a-f0-9]{24}$/);
    expect(await countFiles()).toBe(1);
    expect(fs.existsSync(path.join(__dirname, "../../evil.png"))).toBe(false);
  });

  test("replaces the old image file when a new one is uploaded", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const upload = () =>
      h
        .api()
        .post(`/api/doctor/update-doctor-profile/${doctor._id}`)
        .set("Authorization", token)
        .attach("image", image, { contentType: "image/png" })
        .expect(200);
    const first = (await upload()).body.doctor.profileImage;
    const second = (await upload()).body.doctor.profileImage;
    expect(second).not.toBe(first);
    await h.api().get(`/${first}`).expect(404);
    await h.api().get(`/${second}`).expect(200);
    expect(await countFiles()).toBe(1);
  });

  test("rejects a file that is not a JPEG or PNG", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const res = await h
      .api()
      .post(`/api/doctor/update-doctor-profile/${doctor._id}`)
      .set("Authorization", token)
      .attach("image", Buffer.from("<script>"), { filename: "x.html", contentType: "text/html" })
      .expect(400);
    expect(res.body.error).toMatch(/jpeg or \.png/);
  });

  test("rejects an image over 2 MB", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    await h
      .api()
      .post(`/api/doctor/update-doctor-profile/${doctor._id}`)
      .set("Authorization", token)
      .attach("image", Buffer.alloc(2 * 1024 * 1024 + 1), {
        filename: "big.png",
        contentType: "image/png",
      })
      .expect(400);
  });

  test("cannot update another doctor's profile, and keeps no upload", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    await h
      .api()
      .post(`/api/doctor/update-doctor-profile/${OTHER_DOCTOR_ID}`)
      .set("Authorization", token)
      .attach("image", image, { contentType: "image/png" })
      .expect(403);
    expect(h.listUploads()).toEqual(before);
    expect(await countFiles()).toBe(0);
  });
});
