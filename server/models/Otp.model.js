const mongoose = require("mongoose");

const otpScehma = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, index: true },
  // SHA-256 hash of the code; the plain code is never stored.
  otp: { type: String, required: true },
  userType: { type: String, required: true, enum: ["doctor", "patient"] },
  attempts: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now, expires: "5m" },
});

const OTP = mongoose.model("OTP", otpScehma);

module.exports = OTP;
