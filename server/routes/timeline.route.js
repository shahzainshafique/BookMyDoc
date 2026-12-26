const express = require("express");
const { getTimeline } = require("../controller/timeline.controller");
const { verifyToken, requireRole } = require("../middleware/auth");

const router = express.Router();
router.get("/", verifyToken, requireRole("patient", "doctor"), getTimeline);

module.exports = router;
