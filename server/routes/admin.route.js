const express = require("express");
const { createAdmin, loginAdmin } = require("../controller/admin.controller");
const { verifyToken, requireRole } = require("../middleware/auth");

const router = express.Router();

// Creating an admin needs either an existing admin's token or the
// one-time ADMIN_SETUP_KEY (sent as the X-Admin-Setup-Key header) to
// bootstrap the first admin account.
const allowAdminCreation = (req, res, next) => {
  const setupKey = process.env.ADMIN_SETUP_KEY;
  const provided = req.header("X-Admin-Setup-Key");
  if (setupKey && provided && provided === setupKey) {
    return next();
  }
  return verifyToken(req, res, () =>
    requireRole("admin")(req, res, next)
  );
};

router.post("/signup", allowAdminCreation, createAdmin);
router.post("/login", loginAdmin);

module.exports = router;
