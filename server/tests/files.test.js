const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const h = require("./helpers");
const { resetDemo, DEMO_DOCTOR_EMAIL } = require("../demo/seed");

const PNG = Buffer.from("not really a png, but labelled as one");
const filesColl = () => mongoose.connection.db.collection("files.files");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => jest.restoreAllMocks());

const uploadAs = (token, doctorId, buffer = PNG, contentType = "image/png") =>
  h
    .api()
    .post(`/api/doctor/update-doctor-profile/${doctorId}`)
    .set("Authorization", token)
    .attach("image", buffer, { filename: "photo.png", contentType });

test("serves an uploaded image with its type", async () => {
  const { token, doctor } = await h.signUpAndLoginDoctor();
  const path_ = (await uploadAs(token, doctor._id).expect(200)).body.doctor.profileImage;
  const res = await h.api().get(`/${path_}`).buffer(true).parse((r, cb) => {
    const chunks = [];
    r.on("data", (c) => chunks.push(c));
    r.on("end", () => cb(null, Buffer.concat(chunks)));
  }).expect(200);
  expect(res.headers["content-type"]).toBe("image/png");
  expect(res.headers["x-content-type-options"]).toBe("nosniff");
  expect(res.headers["cache-control"]).toBe("public, max-age=86400");
  expect(Buffer.compare(res.body, PNG)).toBe(0);
});

test("unknown or malformed file ids are 404", async () => {
  await h.api().get("/api/files/not-an-id").expect(404);
  const res = await h.api().get(`/api/files/${new mongoose.Types.ObjectId()}`).expect(404);
  expect(res.body.error).toBe("File not found");
});

test("a rejected file type stores nothing", async () => {
  const { token, doctor } = await h.signUpAndLoginDoctor();
  await uploadAs(token, doctor._id, Buffer.from("GIF89a"), "image/gif").expect(400);
  expect(await filesColl().countDocuments()).toBe(0);
});

test("replacing an old disk photo deletes the disk file", async () => {
  const { token, doctor } = await h.signUpAndLoginDoctor();
  fs.mkdirSync(h.uploadsDir, { recursive: true });
  const legacy = `legacy-${Date.now()}.png`;
  fs.writeFileSync(path.join(h.uploadsDir, legacy), PNG);
  await mongoose.model("Doctor").updateOne({ _id: doctor._id }, { profileImage: `uploads/${legacy}` });
  await uploadAs(token, doctor._id).expect(200);
  expect(fs.existsSync(path.join(h.uploadsDir, legacy))).toBe(false);
});

test("the demo reset deletes demo doctors' photos", async () => {
  await resetDemo();
  const demo = await mongoose.model("Doctor").findOne({ email: DEMO_DOCTOR_EMAIL });
  await require("../config/fileStore").saveFile(PNG, {
    filename: "x",
    contentType: "image/png",
    ownerId: String(demo._id),
  });
  expect(await filesColl().countDocuments({ "metadata.ownerId": String(demo._id) })).toBe(1);
  await resetDemo();
  expect(await filesColl().countDocuments({ "metadata.ownerId": String(demo._id) })).toBe(0);
});
