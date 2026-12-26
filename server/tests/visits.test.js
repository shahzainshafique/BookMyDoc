const mongoose = require("mongoose");
const { TokenVerifier } = require("livekit-server-sdk");
const h = require("./helpers");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);

const LK = { LIVEKIT_URL: "wss://demo.livekit.test", LIVEKIT_API_KEY: "devkey", LIVEKIT_API_SECRET: "a-long-enough-test-secret-0123456789" };
beforeEach(() => {
  h.quietConsole();
  Object.assign(process.env, LK);
});
afterEach(() => Object.keys(LK).forEach((k) => delete process.env[k]));

const todayKey = () => new Date().toISOString().slice(0, 10);

// A booked visit, then moved to the given day straight in the database
// (booking refuses past times).
const visitOn = async (dayKey, status = "pending") => {
  const { token: doctorToken, doctor } = await h.signUpAndLoginDoctor();
  const { token: patientToken, patient } = await h.signUpAndLoginPatient();
  await h.api().post("/api/patient/book-appointment").set("Authorization", patientToken)
    .send({ doctorId: doctor._id, appointmentDate: h.futureDate(2), appointmentTime: "10:00", appointmentLocation: "Clinic" })
    .expect(201);
  const p = await mongoose.model("Patient").findById(patient._id);
  const appointmentId = p.appointments[0].appointmentId;
  const set = { date: new Date(`${dayKey}T00:00:00Z`), status };
  await mongoose.model("Patient").updateOne({ _id: patient._id, "appointments.appointmentId": appointmentId },
    { $set: { "appointments.$.appointmentDate": set.date, "appointments.$.appointmentStatus": status } });
  await mongoose.model("Doctor").updateOne({ _id: doctor._id, "appointments.appointmentId": appointmentId },
    { $set: { "appointments.$.appointmentDate": set.date, "appointments.$.appointmentStatus": status } });
  return { doctorToken, doctor, patientToken, patient, appointmentId };
};

const join = (token, id) => h.api().post(`/api/visits/${id}/join`).set("Authorization", token);

test("both sides of today's visit get a token for the same room", async () => {
  const v = await visitOn(todayKey());
  const verifier = new TokenVerifier(LK.LIVEKIT_API_KEY, LK.LIVEKIT_API_SECRET);

  const p = (await join(v.patientToken, v.appointmentId).expect(200)).body;
  expect(p).toMatchObject({ url: LK.LIVEKIT_URL, room: `visit-${v.appointmentId}`, name: "Ana Lee" });
  expect(p.otherName).toMatch(/^Dr\. /);
  const pClaims = await verifier.verify(p.token);
  expect(pClaims.sub).toBe(`patient:${v.patient._id}`);
  expect(pClaims.name).toBe("Ana Lee");
  expect(pClaims.video).toMatchObject({ roomJoin: true, room: `visit-${v.appointmentId}`, canPublish: true, canSubscribe: true });
  expect(pClaims.exp - pClaims.nbf).toBeLessThanOrEqual(2 * 60 * 60 + 5);

  const d = (await join(v.doctorToken, v.appointmentId).expect(200)).body;
  expect(d.room).toBe(p.room);
  expect(d.otherName).toBe("Ana Lee");
  expect((await verifier.verify(d.token)).sub).toBe(`doctor:${v.doctor._id}`);
});

test("someone else's visit can't be joined", async () => {
  const v = await visitOn(todayKey());
  const { token: stranger } = await h.signUpAndLoginPatient({ email: "other@example.com" });
  const { token: otherDoctor } = await h.signUpAndLoginDoctor({ email: "other.doc@example.com" });
  await join(stranger, v.appointmentId).expect(404);
  await join(otherDoctor, v.appointmentId).expect(404);
  await join(v.patientToken, "not-a-visit").expect(404);
});

test("only on the day, and only for an open visit", async () => {
  const future = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const v = await visitOn(future);
  expect((await join(v.patientToken, v.appointmentId).expect(409)).body.error).toBe("You can join on the day of the visit.");

  const c = await (async () => { await h.clearDb(); return visitOn(todayKey(), "cancelled"); })();
  expect((await join(c.patientToken, c.appointmentId).expect(409)).body.error).toBe("This visit was cancelled.");

  const done = await (async () => { await h.clearDb(); return visitOn(todayKey(), "completed"); })();
  expect((await join(done.doctorToken, done.appointmentId).expect(409)).body.error).toBe("This visit has ended.");
});

test("without LiveKit settings it says video is off", async () => {
  const v = await visitOn(todayKey());
  delete process.env.LIVEKIT_API_SECRET;
  expect((await join(v.patientToken, v.appointmentId).expect(503)).body.error)
    .toBe("Video visits aren't switched on for this server.");
});

test("the config endpoint says whether video is on", async () => {
  const { token } = await h.signUpAndLoginPatient();
  expect((await h.api().get("/api/visits/config").set("Authorization", token).expect(200)).body).toEqual({ enabled: true });
  delete process.env.LIVEKIT_URL;
  expect((await h.api().get("/api/visits/config").set("Authorization", token).expect(200)).body).toEqual({ enabled: false });
});

test("admins and strangers are kept out", async () => {
  await h.api().post("/api/visits/x/join").expect(401);
  await join(h.tokenFor(new mongoose.Types.ObjectId(), "admin"), "x").expect(403);
});
