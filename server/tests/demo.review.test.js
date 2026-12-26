const mongoose = require("mongoose");
const h = require("./helpers");
const { resetDemo, DEMO_DOCTOR_EMAIL } = require("../demo/seed");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => {
  jest.restoreAllMocks();
  delete process.env.DEMO_MODE;
});

const demoDoctorToken = async () => {
  process.env.DEMO_MODE = "true";
  const res = await h.api().post("/api/demo/login").send({ role: "doctor" }).expect(200);
  return res.body;
};

test("a demo token from before the nightly reset still works after it", async () => {
  const { token } = await demoDoctorToken();
  await resetDemo();
  const res = await h.api().get("/api/doctor/stats").set("Authorization", token).expect(200);
  expect(res.body.today).toBe(4);
});

test("walk-in patients added by the demo doctor are removed by the reset", async () => {
  const { token } = await demoDoctorToken();
  await h
    .api()
    .post("/api/doctor/appointments/create-patient")
    .set("Authorization", token)
    .send({ firstname: "Walk", lastname: "In", phonenumber: "03001112222" })
    .expect(200);
  await resetDemo();
  expect(await mongoose.model("Patient").countDocuments({ firstname: "Walk" })).toBe(0);
});

test("walk-in patients added by a real doctor are kept", async () => {
  const { token } = await h.signUpAndLoginDoctor();
  await h
    .api()
    .post("/api/doctor/appointments/create-patient")
    .set("Authorization", token)
    .send({ firstname: "Walk", lastname: "In", phonenumber: "03001112222" })
    .expect(200);
  await resetDemo();
  expect(await mongoose.model("Patient").countDocuments({ firstname: "Walk" })).toBe(1);
});

test("the shared demo doctor's profile and photo can't be changed", async () => {
  const { token, doctor } = await demoDoctorToken();
  const res = await h
    .api()
    .post(`/api/doctor/update-doctor-profile/${doctor._id}`)
    .set("Authorization", token)
    .attach("image", Buffer.from("x"), { filename: "a.png", contentType: "image/png" })
    .field("firstname", "Vandal")
    .expect(403);
  expect(res.body.error).toBe("Profile changes are turned off in the demo.");
  const stored = await mongoose.model("Doctor").findOne({ email: DEMO_DOCTOR_EMAIL });
  expect(stored.firstname).toBe("Sarah");
  expect(await mongoose.connection.db.collection("files.files").countDocuments({ "metadata.ownerId": String(doctor._id) })).toBe(0);
});
