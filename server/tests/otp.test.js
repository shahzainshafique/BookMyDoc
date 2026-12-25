const crypto = require("crypto");
const OTP = require("../models/Otp.model");
const Doctor = require("../models/Doctors.model");
const h = require("./helpers");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => jest.restoreAllMocks());

// Codes are sent only to doctors waiting for verification.
beforeEach(() =>
  h
    .api()
    .post("/api/doctor/signup")
    .send(h.doctorData({ email: "doc@example.com" }))
    .expect(200)
);

const requestOtp = (body = {}) =>
  h.api().post("/api/otp/request-otp").send({ email: "Doc@Example.com", userType: "doctor", ...body });
const verifyOtp = (otp, email = "doc@example.com") =>
  h.api().post("/api/otp/verify-otp").send({ email, otp });

// Make the next generated code predictable.
const nextCode = (code) => jest.spyOn(crypto, "randomInt").mockReturnValue(code);

describe("requesting a code", () => {
  test("stores only a hash of a 4-digit code", async () => {
    nextCode(42);
    await requestOtp().expect(200);
    const stored = await OTP.findOne({ email: "doc@example.com" });
    expect(stored.otp).toBe(crypto.createHash("sha256").update("0042").digest("hex"));
    expect(stored.otp).not.toContain("0042");
  });

  test("logs the code in development when SMTP is not set", async () => {
    nextCode(1234);
    await requestOtp().expect(200);
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining("1234"));
  });

  test("validates the email and user type", async () => {
    await requestOtp({ email: "" }).expect(400);
    await requestOtp({ userType: "admin" }).expect(400);
  });

  test("enforces a resend cooldown", async () => {
    await requestOtp().expect(200);
    await requestOtp().expect(429);
  });

  test("a new code replaces the old one after the cooldown", async () => {
    nextCode(1111);
    await requestOtp().expect(200);
    await OTP.updateMany({}, { createdAt: new Date(Date.now() - 60 * 1000) });
    nextCode(2222);
    await requestOtp().expect(200);
    expect(await OTP.countDocuments()).toBe(1);
    await verifyOtp("1111").expect(401);
    await verifyOtp("2222").expect(200);
  });

  test("expires codes after 5 minutes", () => {
    const ttl = OTP.schema.indexes().find(([fields]) => fields.createdAt);
    expect(ttl[1].expireAfterSeconds).toBe(300);
  });
});

describe("verifying a code", () => {
  test("accepts the right code once", async () => {
    nextCode(4321);
    await requestOtp().expect(200);
    await verifyOtp("4321").expect(200);
    await verifyOtp("4321").expect(400);
  });

  test("matches the email case-insensitively", async () => {
    nextCode(4321);
    await requestOtp().expect(200);
    await verifyOtp("4321", "DOC@example.com").expect(200);
  });

  test("rejects a wrong code", async () => {
    nextCode(4321);
    await requestOtp().expect(200);
    const res = await verifyOtp("0000").expect(401);
    expect(res.body.error).toBe("Incorrect OTP!");
  });

  test("locks the code after 5 wrong attempts", async () => {
    nextCode(4321);
    await requestOtp().expect(200);
    for (let i = 0; i < 5; i++) {
      await verifyOtp("0000").expect(401);
    }
    await verifyOtp("4321").expect(429);
    await verifyOtp("4321").expect(400);
  });

  test("needs an email and a code", async () => {
    await h.api().post("/api/otp/verify-otp").send({ email: "doc@example.com" }).expect(400);
    await h.api().post("/api/otp/verify-otp").send({ otp: "1234" }).expect(400);
  });

  test("an unknown email is a 400", async () => {
    await verifyOtp("1234", "nobody@example.com").expect(400);
  });
});

describe("doctor email verification", () => {
  const login = () =>
    h.api().post("/api/doctor/login").send({ email: "doc@example.com", password: "Secret123!" });

  test("a new doctor cannot log in before verifying", async () => {
    const res = await login().expect(403);
    expect(res.body).toMatchObject({ needsVerification: true, email: "doc@example.com" });
    expect(res.body.token).toBeUndefined();
  });

  test("a wrong password is still a 401, not a verification prompt", async () => {
    await h
      .api()
      .post("/api/doctor/login")
      .send({ email: "doc@example.com", password: "wrong" })
      .expect(401);
  });

  test("verifying the code lets the doctor log in", async () => {
    nextCode(2468);
    await requestOtp().expect(200);
    await verifyOtp("2468").expect(200);
    expect((await Doctor.findOne({ email: "doc@example.com" })).isVerified).toBe(true);
    const res = await login().expect(200);
    expect(res.body.token).toBeDefined();
  });

  test("a wrong code leaves the doctor unverified", async () => {
    nextCode(2468);
    await requestOtp().expect(200);
    await verifyOtp("1111").expect(401);
    await login().expect(403);
  });

  test("accounts from before verification existed can still log in", async () => {
    await Doctor.collection.insertOne({
      ...h.doctorData({ email: "legacy@example.com" }),
      password: (await Doctor.findOne({ email: "doc@example.com" })).password,
    });
    await h
      .api()
      .post("/api/doctor/login")
      .send({ email: "legacy@example.com", password: "Secret123!" })
      .expect(200);
  });

  test("no code is sent for verified or unknown doctors, with the same reply", async () => {
    await Doctor.updateOne({ email: "doc@example.com" }, { isVerified: true });
    const verified = await requestOtp().expect(200);
    const unknown = await requestOtp({ email: "nobody@example.com" }).expect(200);
    expect(verified.body).toEqual(unknown.body);
    expect(await OTP.countDocuments()).toBe(0);
  });

  test("a patient code does not verify a doctor with the same email", async () => {
    await Doctor.updateOne({ email: "doc@example.com" }, { isVerified: false });
    nextCode(1357);
    await requestOtp({ userType: "patient" }).expect(200);
    await verifyOtp("1357").expect(200);
    await login().expect(403);
  });
});
