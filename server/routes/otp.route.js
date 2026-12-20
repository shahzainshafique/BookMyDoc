const express = require("express");
const { requestOtp, verifyOtp } = require("../controller/otp.controller");
const router = express.Router();

router.post("/request-otp", requestOtp);
router.post("/verify-otp", verifyOtp);

module.exports = router;
