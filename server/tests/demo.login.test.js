const { api, startDb, clearDb, stopDb, quietConsole } = require("./helpers");
const { DEMO_DOCTOR_EMAIL, DEMO_PATIENT_EMAIL } = require("../demo/seed");

beforeAll(startDb);
afterEach(clearDb);
afterAll(stopDb);
beforeEach(quietConsole);
afterEach(() => {
  jest.restoreAllMocks();
  delete process.env.DEMO_MODE;
});

const demoLogin = (role) => api().post("/api/demo/login").send({ role });

test("returns 404 when DEMO_MODE is not set", async () => {
  await demoLogin("doctor").expect(404);
});

describe("with DEMO_MODE=true", () => {
  beforeEach(() => {
    process.env.DEMO_MODE = "true";
  });

  test("signs in as the demo doctor, seeding on first use", async () => {
    const res = await demoLogin("doctor").expect(200);
    expect(res.body.userType).toBe("doctor");
    expect(res.body.expiresIn).toBe("86400");
    expect(res.body.doctor.email).toBe(DEMO_DOCTOR_EMAIL);
    expect(res.body.doctor.password).toBeUndefined();

    const stats = await api()
      .get("/api/doctor/stats")
      .set("Authorization", `Bearer ${res.body.token}`)
      .expect(200);
    expect(stats.body.today).toBe(4);
  });

  test("signs in as the demo patient", async () => {
    const res = await demoLogin("patient").expect(200);
    expect(res.body.userType).toBe("patient");
    expect(res.body.expiresIn).toBe("3600");
    expect(res.body.patient.email).toBe(DEMO_PATIENT_EMAIL);
    await api()
      .get("/api/patient/get-appointments")
      .set("Authorization", `Bearer ${res.body.token}`)
      .expect(200);
  });

  test("rejects other roles", async () => {
    const res = await demoLogin("admin").expect(400);
    expect(res.body.error).toBe("Unknown demo role");
  });
});
