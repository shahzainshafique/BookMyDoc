const mongoose = require("mongoose");
const Doctor = require("../models/Doctors.model");
const OTP = require("../models/Otp.model");
const { fixIndexes } = require("../config/fixIndexes");
const h = require("./helpers");

beforeAll(h.startDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => jest.restoreAllMocks());

// Recreate the collections with the indexes older versions of the app built.
const setUpOldDatabase = async () => {
  await mongoose.connection.db.dropDatabase();
  await Doctor.collection.createIndex({ "appointments.appointmentId": 1 }, { unique: true });
  await OTP.collection.createIndex({ createdAt: 1 }, { expireAfterSeconds: 10 });
  await Doctor.collection.insertOne({
    firstname: "First",
    lastname: "Doctor",
    email: "first@example.com",
    password: "x",
    specialization: "X",
    appointments: [],
  });
};

const indexNamed = async (model, name) =>
  (await model.collection.indexes()).find((i) => i.name === name);

test("reproduces the old bug before the fix", async () => {
  await setUpOldDatabase();
  await expect(
    Doctor.collection.insertOne({ email: "second@example.com", appointments: [] })
  ).rejects.toMatchObject({ code: 11000 });
});

test("replaces the old indexes so a second doctor can sign up", async () => {
  await setUpOldDatabase();

  const fixed = await fixIndexes();
  expect(fixed).toEqual(["doctors appointment id index", "OTP expiry index"]);

  const appointmentIndex = await indexNamed(Doctor, "appointments.appointmentId_1");
  expect(appointmentIndex.unique).toBe(true);
  expect(appointmentIndex.partialFilterExpression).toBeDefined();
  expect((await indexNamed(OTP, "createdAt_1")).expireAfterSeconds).toBe(300);

  await h.api().post("/api/doctor/signup").send(h.doctorData()).expect(200);
  expect(await Doctor.countDocuments()).toBe(2);
});

test("does nothing on a database that is already up to date", async () => {
  await setUpOldDatabase();
  await fixIndexes();
  expect(await fixIndexes()).toEqual([]);
});

test("works on an empty database", async () => {
  await mongoose.connection.db.dropDatabase();
  expect(await fixIndexes()).toEqual([]);
  expect(await indexNamed(Doctor, "appointments.appointmentId_1")).toBeDefined();
  expect((await indexNamed(OTP, "createdAt_1")).expireAfterSeconds).toBe(300);
});
