const jwt = require("jsonwebtoken");
const Doctor = require("../models/Doctors.model");
const Patient = require("../models/Patients.model");
const h = require("./helpers");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => jest.restoreAllMocks());

describe("doctor signup and login", () => {
  test("signs up without returning the password and stores it hashed", async () => {
    const res = await h.api().post("/api/doctor/signup").send(h.doctorData()).expect(200);
    expect(res.body.password).toBeUndefined();
    expect(res.body.email).toBe("house@example.com");

    const stored = await Doctor.findOne({ email: "house@example.com" });
    expect(stored.password).not.toBe("Secret123!");
    expect(stored.password).toMatch(/^\$2[aby]\$/);
  });

  test("ignores fields a client should not set", async () => {
    await h
      .api()
      .post("/api/doctor/signup")
      .send(
        h.doctorData({
          appointments: [
            {
              appointmentId: "x",
              appointmentDate: new Date(),
              appointmentTime: "10:00",
              appointmentLocation: "X",
            },
          ],
        })
      )
      .expect(200);
    const stored = await Doctor.findOne({ email: "house@example.com" });
    expect(stored.appointments).toHaveLength(0);
  });

  test("rejects a duplicate email with 409", async () => {
    await h.api().post("/api/doctor/signup").send(h.doctorData()).expect(200);
    const res = await h.api().post("/api/doctor/signup").send(h.doctorData()).expect(409);
    expect(res.body.error).toBe("Email already exists!");
  });

  test("rejects missing required fields with 400", async () => {
    await h.api().post("/api/doctor/signup").send({ email: "a@b.c" }).expect(400);
  });

  test("logs in and issues a doctor token", async () => {
    const { token, doctor } = await h.signUpAndLoginDoctor();
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    expect(payload).toMatchObject({ id: doctor._id, role: "doctor" });
    expect(doctor.password).toBeUndefined();
  });

  test("returns the same 401 for a wrong password and an unknown email", async () => {
    await h.api().post("/api/doctor/signup").send(h.doctorData()).expect(200);
    const wrong = await h
      .api()
      .post("/api/doctor/login")
      .send({ email: "house@example.com", password: "nope" })
      .expect(401);
    const unknown = await h
      .api()
      .post("/api/doctor/login")
      .send({ email: "nobody@example.com", password: "nope" })
      .expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  test("does not accept a query object as the email", async () => {
    await h.api().post("/api/doctor/signup").send(h.doctorData()).expect(200);
    await h
      .api()
      .post("/api/doctor/login")
      .send({ email: { $ne: null }, password: "Secret123!" })
      .expect(401);
  });
});

describe("patient signup and login", () => {
  test("signs up as a full account even if isGuest is sent", async () => {
    const res = await h
      .api()
      .post("/api/patient/signup")
      .send(h.patientData({ isGuest: true }))
      .expect(200);
    expect(res.body.password).toBeUndefined();
    const stored = await Patient.findOne({ email: "ana@example.com" });
    expect(stored.isGuest).toBe(false);
  });

  test("logs in and issues a patient token", async () => {
    const { token, patient } = await h.signUpAndLoginPatient();
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    expect(payload).toMatchObject({ id: patient._id, role: "patient" });
  });

  test("guest records created by doctors cannot log in", async () => {
    await Patient.create({
      firstname: "Walk",
      lastname: "In",
      phonenumber: "03000000000",
      email: "guest@example.com",
      isGuest: true,
    });
    await h
      .api()
      .post("/api/patient/login")
      .send({ email: "guest@example.com", password: "" })
      .expect(401);
  });
});

describe("token checks", () => {
  test("no token is a 401", async () => {
    await h.api().get("/api/patient/get-appointments").expect(401);
  });

  test("a token signed with another secret is a 401", async () => {
    const forged = jwt.sign({ id: "64b000000000000000000001", role: "patient" }, "other");
    await h.api().get("/api/patient/get-appointments").set("Authorization", forged).expect(401);
  });

  test("a token without a role is a 401", async () => {
    const legacy = jwt.sign({ id: "64b000000000000000000001" }, process.env.JWT_SECRET);
    await h.api().get("/api/patient/get-appointments").set("Authorization", legacy).expect(401);
  });

  test("an expired token is a 401", async () => {
    const expired = jwt.sign(
      { id: "64b000000000000000000001", role: "patient" },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    await h.api().get("/api/patient/get-appointments").set("Authorization", expired).expect(401);
  });

  test("accepts a Bearer prefix", async () => {
    const { token } = await h.signUpAndLoginPatient();
    await h
      .api()
      .get("/api/patient/get-appointments")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
  });

  test("a patient token is refused on doctor routes", async () => {
    const { token, patient } = await h.signUpAndLoginPatient();
    await h
      .api()
      .get(`/api/doctor/appointments/${patient._id}`)
      .set("Authorization", token)
      .expect(403);
  });

  test("a doctor token is refused on patient routes", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    await h.api().get("/api/patient/get-appointments").set("Authorization", token).expect(403);
  });
});

describe("routing", () => {
  test("a wrong HTTP method is a JSON 404", async () => {
    const res = await h.api().get("/api/doctor/login").expect(404);
    expect(res.body).toEqual({ error: "Not found" });
  });

  test("malformed JSON is a 400", async () => {
    const res = await h
      .api()
      .post("/api/patient/login")
      .set("Content-Type", "application/json")
      .send("{bad")
      .expect(400);
    expect(res.body).toEqual({ error: "Malformed JSON body" });
  });

  test("does not advertise Express", async () => {
    const res = await h.api().get("/api/nothing");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("health check", () => {
  test("GET /api/health answers ok without a database call", async () => {
    const res = await require("supertest")(require("../app")).get("/api/health").expect(200);
    expect(res.body).toEqual({ ok: true });
  });
});
