const crypto = require("crypto");
const nodemailer = require("nodemailer");

const OTP = require("../models/Otp.model");
const Doctor = require("../models/Doctors.model");

const OTP_LENGTH = 4; // the client's OTP screen has 4 inputs
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 30 * 1000;
const USER_TYPES = ["doctor", "patient"];

const generateOtp = () =>
  crypto
    .randomInt(0, 10 ** OTP_LENGTH)
    .toString()
    .padStart(OTP_LENGTH, "0");

const hashOtp = (otp) =>
  crypto.createHash("sha256").update(String(otp)).digest("hex");

const normalizeEmail = (email) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";

const sendOtpEmail = async (email, otp) => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[dev] OTP for ${email}: ${otp}`);
      return;
    }
    throw new Error("Email delivery is not configured");
  }

  const port = Number(SMTP_PORT) || 587;
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  await transporter.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to: email,
    subject: "Your BookMyDoc verification code",
    text: `Your BookMyDoc verification code is ${otp}. It expires in 5 minutes.`,
    html: `<p>Your BookMyDoc verification code is <b>${otp}</b>.</p><p>It expires in 5 minutes.</p>`,
  });
};

exports.requestOtp = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const { userType } = req.body;
  if (!email || !USER_TYPES.includes(userType)) {
    return res.status(400).send({ error: "A valid email and user type are required" });
  }
  try {
    // Doctors get codes only while their account waits for verification.
    // The reply is the same either way, so it does not reveal which emails
    // have accounts.
    if (userType === "doctor") {
      const pending = await Doctor.exists({ email, isVerified: false });
      if (!pending) {
        return res.status(200).send({ message: "OTP sent successfully" });
      }
    }

    const recent = await OTP.findOne({ email }).sort({ createdAt: -1 });
    if (recent && Date.now() - recent.createdAt.getTime() < RESEND_COOLDOWN_MS) {
      return res
        .status(429)
        .send({ error: "Please wait before requesting another code" });
    }

    const otp = generateOtp();
    await OTP.deleteMany({ email });
    await OTP.create({ email, userType, otp: hashOtp(otp) });
    await sendOtpEmail(email, otp);
    return res.status(200).send({ message: "OTP sent successfully" });
  } catch (error) {
    console.error("Error sending OTP:", error);
    return res.status(500).send({ error: "Error sending OTP" });
  }
};

exports.verifyOtp = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = req.body.otp;
    if (!email || otp === undefined || otp === null) {
      return res.status(400).send({ error: "Email and OTP are required" });
    }

    const otpFound = await OTP.findOne({ email }).sort({ createdAt: -1 });
    if (!otpFound) {
      return res.status(400).send({ error: "OTP expired or not found for this email!" });
    }

    if (otpFound.attempts >= MAX_ATTEMPTS) {
      await OTP.deleteMany({ email });
      return res
        .status(429)
        .send({ error: "Too many attempts. Please request a new code." });
    }

    const expected = Buffer.from(otpFound.otp, "hex");
    const given = Buffer.from(hashOtp(otp), "hex");
    if (!crypto.timingSafeEqual(expected, given)) {
      otpFound.attempts += 1;
      await otpFound.save();
      return res.status(401).send({ error: "Incorrect OTP!" });
    }

    // A code can only be used once.
    await OTP.deleteMany({ email });
    if (otpFound.userType === "doctor") {
      await Doctor.updateOne({ email }, { $set: { isVerified: true } });
    }
    return res.status(200).send({ message: "OTP Verified successfully!" });
  } catch (error) {
    console.error("Error verifying OTP:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
