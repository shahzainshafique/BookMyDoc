const express = require("express");
const c = require("../controller/chat.controller");
const { verifyToken, requireRole } = require("../middleware/auth");

const router = express.Router();
const signedIn = [verifyToken, requireRole("patient", "doctor")];

router.get("/conversations", ...signedIn, c.listConversations);
router.get("/unread", ...signedIn, c.unreadCount);
router.get("/:otherId/messages", ...signedIn, c.getMessages);
router.post("/:otherId/messages", ...signedIn, c.sendMessage);
router.post("/:otherId/read", ...signedIn, c.markRead);

module.exports = router;
