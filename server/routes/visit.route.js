const express = require("express");
const c = require("../controller/visit.controller");
const { verifyToken, requireRole } = require("../middleware/auth");

const router = express.Router();
const signedIn = [verifyToken, requireRole("patient", "doctor")];

router.get("/config", ...signedIn, c.getConfig);
router.post("/:appointmentId/join", ...signedIn, c.joinVisit);

module.exports = router;
