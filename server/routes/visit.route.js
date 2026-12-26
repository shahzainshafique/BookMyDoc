const express = require("express");
const c = require("../controller/visit.controller");
const n = require("../controller/visitNotes.controller");
const { verifyToken, requireRole } = require("../middleware/auth");

const router = express.Router();
const signedIn = [verifyToken, requireRole("patient", "doctor")];

router.get("/config", ...signedIn, c.getConfig);
router.post("/:appointmentId/join", ...signedIn, c.joinVisit);

router.get("/:appointmentId/notes", ...signedIn, n.getNotes);
router.put("/:appointmentId/notes", ...signedIn, n.save);
router.post("/:appointmentId/notes/request", ...signedIn, n.requestNotes);
router.post("/:appointmentId/notes/consent", ...signedIn, n.consent);
router.post("/:appointmentId/notes/stop", ...signedIn, n.stop);
router.post("/:appointmentId/notes/segments", ...signedIn, n.addSegment);
router.post("/:appointmentId/notes/draft", ...signedIn, n.draft);

module.exports = router;
