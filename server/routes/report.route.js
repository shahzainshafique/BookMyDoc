const express = require("express");
const c = require("../controller/report.controller");
const { verifyToken, requireRole } = require("../middleware/auth");

const router = express.Router();
const signedIn = [verifyToken, requireRole("patient", "doctor")];

router.get("/", ...signedIn, c.listReports);
router.post("/", ...signedIn, c.takeFile, c.uploadReport);
router.get("/:id", ...signedIn, c.getReport);
router.get("/:id/file", ...signedIn, c.getReportFile);
router.post("/:id/retry", ...signedIn, c.retryReport);
router.delete("/:id", ...signedIn, c.deleteReport);

module.exports = router;
