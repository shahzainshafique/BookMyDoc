const Doctor = require("../models/Doctors.model");
const { resetDemo } = require("./seed");
const { scheduleDailyReset } = require("./schedule");

const demoDataExists = async () => Boolean(await Doctor.exists({ isDemo: true }));

// With DEMO_MODE=true: seeds demo data if there is none yet and schedules
// the nightly reset. Returns the schedule, or null when demo mode is off.
const startDemoMode = async ({
  env = process.env,
  reset = resetDemo,
  schedule = scheduleDailyReset,
  hasDemoData = demoDataExists,
  log = console.log,
} = {}) => {
  if (env.DEMO_MODE !== "true") return null;
  if (!(await hasDemoData())) {
    log("Seeded demo data:", await reset());
  }
  return schedule(reset, { hourUtc: 3, log });
};

module.exports = { startDemoMode };
