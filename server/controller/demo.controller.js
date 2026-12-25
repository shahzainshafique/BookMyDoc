const Doctor = require("../models/Doctors.model");
const Patient = require("../models/Patients.model");
const { signToken } = require("../middleware/auth");
const { resetDemo, DEMO_DOCTOR_EMAIL, DEMO_PATIENT_EMAIL } = require("../demo/seed");

const ROLES = {
  doctor: { Model: Doctor, email: DEMO_DOCTOR_EMAIL, expiresIn: "1d", seconds: "86400" },
  patient: { Model: Patient, email: DEMO_PATIENT_EMAIL, expiresIn: "1h", seconds: "3600" },
};

// Demo routes exist only when DEMO_MODE=true; checked per request so the
// setting can't be forgotten in a long-running process's cached state.
exports.requireDemoMode = (req, res, next) => {
  if (process.env.DEMO_MODE !== "true") {
    return res.status(404).send({ error: "Not found" });
  }
  return next();
};

// Signs in as the demo doctor or patient, with the same response the
// normal logins give. Seeds the demo data if it isn't there yet.
exports.demoLogin = async (req, res) => {
  const role = req.body && req.body.role;
  const config = Object.prototype.hasOwnProperty.call(ROLES, role) ? ROLES[role] : null;
  if (!config) {
    return res.status(400).send({ error: "Unknown demo role" });
  }
  try {
    const find = () => config.Model.findOne({ email: config.email, isDemo: true });
    let account = await find();
    if (!account) {
      await resetDemo();
      account = await find();
    }
    if (!account) {
      return res.status(503).send({ error: "Demo is not available right now" });
    }
    const token = signToken(account._id, role, config.expiresIn);
    return res
      .status(200)
      .send({ [role]: account, token, expiresIn: config.seconds, userType: role });
  } catch (error) {
    console.error("Error signing in to the demo:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
