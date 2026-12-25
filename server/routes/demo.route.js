const express = require("express");
const { requireDemoMode, demoLogin } = require("../controller/demo.controller");

const router = express.Router();

router.post("/login", requireDemoMode, demoLogin);

module.exports = router;
