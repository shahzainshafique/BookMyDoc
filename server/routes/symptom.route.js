const express = require("express");
const c = require("../controller/symptom.controller");
const { verifyToken, requireRole } = require("../middleware/auth");

const router = express.Router();
const patientOnly = [verifyToken, requireRole("patient")];

router.get("/examples", ...patientOnly, c.listExamples);
router.post("/check", ...patientOnly, c.checkSymptoms);

module.exports = router;
