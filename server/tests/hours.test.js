const mongoose = require("mongoose");
const h = require("./helpers");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => jest.restoreAllMocks());

const Doctor = () => mongoose.model("Doctor");
const WEEK = [
  { dayOfWeek: "Monday", startTime: "09:00", endTime: "13:00" },
  { dayOfWeek: "Thursday", startTime: "14:00", endTime: "18:30" },
];
const BAD = [{ dayOfWeek: "Monday", startTime: "17:00", endTime: "09:00" }];
const strip = (slots) => slots.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime }));

test("signup stores valid working hours", async () => {
  await h.api().post("/api/doctor/signup").send(h.doctorData({ availableSlots: WEEK })).expect(200);
  expect(strip((await Doctor().findOne({})).availableSlots)).toEqual(WEEK);
});

test("signup with bad hours is refused and creates no account", async () => {
  const res = await h.api().post("/api/doctor/signup").send(h.doctorData({ availableSlots: BAD })).expect(400);
  expect(res.body.error).toBe("Monday must end after it starts");
  expect(await Doctor().countDocuments()).toBe(0);
});

test("the profile page saves valid hours, sent as JSON in the form", async () => {
  const { token, doctor } = await h.signUpAndLoginDoctor();
  await h.api().post(`/api/doctor/update-doctor-profile/${doctor._id}`).set("Authorization", token)
    .field("availableSlots", JSON.stringify(WEEK)).expect(200);
  expect(strip((await Doctor().findById(doctor._id)).availableSlots)).toEqual(WEEK);
});

test("bad hours on the profile page are refused and nothing changes", async () => {
  const { token, doctor } = await h.signUpAndLoginDoctor();
  const before = strip((await Doctor().findById(doctor._id)).availableSlots);
  for (const value of [JSON.stringify(BAD), "not json"]) {
    await h.api().post(`/api/doctor/update-doctor-profile/${doctor._id}`).set("Authorization", token)
      .field("availableSlots", value).field("firstname", "Changed").expect(400);
  }
  const after = await Doctor().findById(doctor._id);
  expect(strip(after.availableSlots)).toEqual(before);
  expect(after.firstname).toBe("Gregory");
});
